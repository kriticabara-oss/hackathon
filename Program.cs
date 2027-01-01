using System.Text.Json;
using AccessibilityNavigator.Api;
using AccessibilityNavigator.Api.Data;

const string SessionCookieName = "an_session";
var sessionLifetime = TimeSpan.FromDays(30);

var builder = WebApplication.CreateBuilder(args);

builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    options.SerializerOptions.PropertyNameCaseInsensitive = true;
});

var allowedOrigins = builder.Configuration
    .GetSection("Cors:AllowedOrigins")
    .Get<string[]>() ??
    [
        "http://localhost:5000",
        "http://127.0.0.1:5000",
        "http://localhost:8000",
        "http://127.0.0.1:8000"
    ];

builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
    {
        policy.WithOrigins(allowedOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
    });
});

var configuredDbPath = builder.Configuration["Database:Path"] ?? "data/accessibility.db";
var dbPath = Path.IsPathRooted(configuredDbPath)
    ? configuredDbPath
    : Path.Combine(builder.Environment.ContentRootPath, configuredDbPath);

var database = new Database(dbPath);
builder.Services.AddSingleton(database);

var app = builder.Build();

app.UseCors("Frontend");

// Serve only the static frontend files from the parent directory (never /backend or *.db).
var frontendRoot = Path.GetFullPath(Path.Combine(app.Environment.ContentRootPath, ".."));
var jsRoot = Path.Combine(frontendRoot, "js");

IResult ServeFrontendFile(string fullPath, string contentType)
{
    if (!File.Exists(fullPath)) return Results.NotFound();
    return Results.File(fullPath, contentType);
}

app.MapGet("/", () => ServeFrontendFile(Path.Combine(frontendRoot, "index.html"), "text/html; charset=utf-8"));
app.MapGet("/index.html", () => ServeFrontendFile(Path.Combine(frontendRoot, "index.html"), "text/html; charset=utf-8"));
app.MapGet("/styles.css", () => ServeFrontendFile(Path.Combine(frontendRoot, "styles.css"), "text/css; charset=utf-8"));
app.MapGet("/js/{fileName}", (string fileName) =>
{
    if (string.IsNullOrWhiteSpace(fileName) ||
        !fileName.EndsWith(".js", StringComparison.OrdinalIgnoreCase) ||
        fileName.Contains('/') || fileName.Contains('\\') || fileName.Contains(".."))
    {
        return Results.NotFound();
    }

    var fullPath = Path.GetFullPath(Path.Combine(jsRoot, fileName));
    if (!fullPath.StartsWith(jsRoot, StringComparison.OrdinalIgnoreCase))
    {
        return Results.NotFound();
    }

    return ServeFrontendFile(fullPath, "application/javascript; charset=utf-8");
});

// Helper to resolve current signed-in visitor from HttpOnly session cookie
UserDto? GetCurrentUser(HttpContext ctx, Database db)
{
    ctx.Request.Cookies.TryGetValue(SessionCookieName, out var token);
    return db.GetSessionUser(token);
}

// ---------- Health ----------
app.MapGet("/api/health", () => Results.Ok(new { status = "ok", db = Path.GetFileName(dbPath) }));

// ---------- Auth (Simple visitor session, no password) ----------
app.MapGet("/api/auth/me", (HttpContext ctx, Database db) =>
{
    var user = GetCurrentUser(ctx, db);
    return user is null
        ? Results.Unauthorized()
        : Results.Ok(user);
});

app.MapPost("/api/auth/login", (LoginRequest req, HttpContext ctx, Database db) =>
{
    var name = (req.Name ?? string.Empty).Trim();
    var email = (req.Email ?? string.Empty).Trim().ToLowerInvariant();

    if (string.IsNullOrEmpty(name) || string.IsNullOrEmpty(email) || !email.Contains('@'))
    {
        return Results.BadRequest(new { error = "Enter a display name and a valid email address." });
    }

    if (ctx.Request.Cookies.TryGetValue(SessionCookieName, out var oldToken))
    {
        db.DeleteSession(oldToken);
    }

    var (token, user) = db.CreateSession(name, email, sessionLifetime);

    ctx.Response.Cookies.Append(SessionCookieName, token, new CookieOptions
    {
        HttpOnly = true,
        SameSite = SameSiteMode.Lax,
        Secure = ctx.Request.IsHttps,
        Path = "/",
        Expires = DateTimeOffset.UtcNow.Add(sessionLifetime)
    });

    return Results.Ok(user);
});

app.MapPost("/api/auth/logout", (HttpContext ctx, Database db) =>
{
    if (ctx.Request.Cookies.TryGetValue(SessionCookieName, out var token))
    {
        db.DeleteSession(token);
    }

    ctx.Response.Cookies.Delete(SessionCookieName, new CookieOptions
    {
        Path = "/",
        SameSite = SameSiteMode.Lax,
        HttpOnly = true,
        Secure = ctx.Request.IsHttps
    });

    return Results.NoContent();
});

// ---------- Places ----------
app.MapGet("/api/places", (Database db) => Results.Ok(db.GetAllPlaces()));

app.MapGet("/api/places/{id}", (string id, Database db) =>
{
    var place = db.GetPlaceById(id);
    return place is null ? Results.NotFound(new { error = "Place not found." }) : Results.Ok(place);
});

app.MapPost("/api/places", (CreatePlaceRequest req, HttpContext ctx, Database db) =>
{
    var name = (req.Name ?? string.Empty).Trim();
    var address = (req.Address ?? string.Empty).Trim();
    var category = string.IsNullOrWhiteSpace(req.Category) ? "Other" : req.Category.Trim();

    if (string.IsNullOrEmpty(name) || string.IsNullOrEmpty(address))
    {
        return Results.BadRequest(new { error = "Please provide both a place name and an address." });
    }

    if (req.Lat is not double lat || req.Lng is not double lng ||
        !double.IsFinite(lat) || !double.IsFinite(lng) ||
        lat < -90 || lat > 90 || lng < -180 || lng > 180)
    {
        return Results.BadRequest(new { error = "Please enter valid latitude (-90 to 90) and longitude (-180 to 180) values." });
    }

    var currentUser = GetCurrentUser(ctx, db);
    var reports = new List<ReportDto>();

    if (req.InitialReport is not null)
    {
        var features = FeatureRules.NormalizeFeatures(req.InitialReport.Features);
        var note = (req.InitialReport.Note ?? string.Empty).Trim();

        if (FeatureRules.HasAnyVote(features) || !string.IsNullOrEmpty(note))
        {
            if (currentUser is null)
            {
                return Results.Json(
                    new { error = "Sign in first to attach your accessibility report." },
                    statusCode: StatusCodes.Status401Unauthorized
                );
            }

            reports.Add(new ReportDto(
                Id: Database.GenerateId("rep"),
                AuthorName: currentUser.Name,
                AuthorEmail: currentUser.Email,
                CreatedAt: DateTimeOffset.UtcNow.ToString("O"),
                Features: features,
                Note: note
            ));
        }
    }

    var placeId = string.IsNullOrWhiteSpace(req.Id) ? Database.GenerateId("place") : req.Id.Trim();
    var created = new PlaceDto(
        Id: placeId,
        Name: name,
        Address: address,
        Category: category,
        Lat: lat,
        Lng: lng,
        OsmId: (req.OsmId ?? string.Empty).Trim(),
        OsmType: (req.OsmType ?? string.Empty).Trim(),
        CreatedAt: DateTimeOffset.UtcNow.ToString("O"),
        CreatedBy: currentUser?.Email ?? "anonymous",
        Reports: reports
    );

    try
    {
        var saved = db.CreatePlace(created);
        return Results.Created($"/api/places/{Uri.EscapeDataString(saved.Id)}", saved);
    }
    catch (Microsoft.Data.Sqlite.SqliteException ex) when (ex.SqliteErrorCode == 19)
    {
        return Results.Conflict(new { error = "A place with that ID already exists." });
    }
});

app.MapDelete("/api/places/{id}", (string id, Database db) =>
{
    var deleted = db.DeletePlace(id);
    return deleted ? Results.NoContent() : Results.NotFound(new { error = "Place not found." });
});

app.MapDelete("/api/places", (Database db) =>
{
    db.DeleteAllPlaces();
    return Results.NoContent();
});

app.MapPost("/api/places/bulk", (List<BulkImportPlaceDto> items, Database db) =>
{
    if (items is null || items.Count == 0)
    {
        return Results.BadRequest(new { error = "Provide a non-empty array of places." });
    }

    var (added, places) = db.BulkImportPlaces(items);
    return Results.Ok(new BulkImportResponse(added, places));
});

// ---------- Reports ----------
app.MapPut("/api/places/{placeId}/reports", (string placeId, UpsertReportRequest req, HttpContext ctx, Database db) =>
{
    var currentUser = GetCurrentUser(ctx, db);
    if (currentUser is null)
    {
        return Results.Json(
            new { error = "Sign in first to submit or update a report." },
            statusCode: StatusCodes.Status401Unauthorized
        );
    }

    var features = FeatureRules.NormalizeFeatures(req.Features);
    var note = (req.Note ?? string.Empty).Trim();

    if (!FeatureRules.HasAnyVote(features) && string.IsNullOrEmpty(note))
    {
        return Results.BadRequest(new { error = "Select at least one feature or add a short note." });
    }

    var report = new ReportDto(
        Id: Database.GenerateId("rep"),
        AuthorName: currentUser.Name,
        AuthorEmail: currentUser.Email,
        CreatedAt: DateTimeOffset.UtcNow.ToString("O"),
        Features: features,
        Note: note
    );

    var updated = db.UpsertReport(placeId, report);
    return updated is null
        ? Results.NotFound(new { error = "Place not found." })
        : Results.Ok(updated);
});

app.Run();
