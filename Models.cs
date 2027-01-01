namespace AccessibilityNavigator.Api;

public sealed record UserDto(string Name, string Email);

public sealed record LoginRequest(string? Name, string? Email);

public sealed record ReportDto(
    string Id,
    string AuthorName,
    string AuthorEmail,
    string CreatedAt,
    Dictionary<string, bool?> Features,
    string Note
);

public sealed record PlaceDto(
    string Id,
    string Name,
    string Address,
    string Category,
    double Lat,
    double Lng,
    string OsmId,
    string OsmType,
    string CreatedAt,
    string CreatedBy,
    List<ReportDto> Reports
);

public sealed record UpsertReportRequest(
    Dictionary<string, bool?>? Features,
    string? Note
);

public sealed record CreatePlaceRequest(
    string? Id,
    string? Name,
    string? Address,
    string? Category,
    double? Lat,
    double? Lng,
    string? OsmId,
    string? OsmType,
    UpsertReportRequest? InitialReport
);

public sealed record BulkImportReportDto(
    string? Id,
    string? AuthorName,
    string? AuthorEmail,
    string? CreatedAt,
    Dictionary<string, bool?>? Features,
    string? Note
);

public sealed record BulkImportPlaceDto(
    string? Id,
    string? Name,
    string? Address,
    string? Category,
    double? Lat,
    double? Lng,
    string? OsmId,
    string? OsmType,
    string? CreatedAt,
    string? CreatedBy,
    List<BulkImportReportDto>? Reports
);

public sealed record BulkImportResponse(int Added, List<PlaceDto> Places);

public static class FeatureRules
{
    public static readonly string[] AllowedKeys = ["stepFree", "ramp", "lift", "toilet", "parking"];

    public static Dictionary<string, bool?> NormalizeFeatures(Dictionary<string, bool?>? raw)
    {
        var result = new Dictionary<string, bool?>(StringComparer.Ordinal);
        foreach (var key in AllowedKeys)
        {
            if (raw is not null && raw.TryGetValue(key, out var val))
            {
                result[key] = val;
            }
            else
            {
                result[key] = null;
            }
        }
        return result;
    }

    public static bool HasAnyVote(Dictionary<string, bool?> features) =>
        features.Values.Any(v => v is not null);
}
