using System.Text.Json;
using Api.Services;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

public class CalculationServiceTests
{
    private readonly CalculationService _svc =
        new CalculationService(NullLogger<CalculationService>.Instance);

    private static Dictionary<string, double> AsDict(string json)
        => JsonSerializer.Deserialize<Dictionary<string, double>>(json)!;

    /// <summary>
    /// Tests for the CaluculateQuality method - calculates product quality based on produced units and waste.
    /// Quality = ((producedUnits - waste) / producedUnits) * 100
    /// </summary>
    [Fact]
    public void CaluculateQuality_Returns_Expected_Percentage()
    {

        var producedUnitsJson = """
        [
          {
            "values": [
              [1704067200000, 100],
              [1704070800000, 110]
            ]
          }
        ]
        """;

        var wasteJson = """
        {
          "2024-01-01": 2
        }
        """;

        var svc = new CalculationService(NullLogger<CalculationService>.Instance);

        var resultJson = svc.CaluculateQuality(producedUnitsJson, wasteJson);

        var dict = JsonSerializer.Deserialize<Dictionary<string, double>>(resultJson);

        Assert.NotNull(dict);
        Assert.True(dict!.ContainsKey("2024-01-01"));

        Assert.Equal(80.00, dict["2024-01-01"]);
    }

    [Fact]
    public void CaluculateQuality_Returns_0_When_ActualUnits_Is_0()
    {
        var producedUnitsJson = """
        [
          {
            "values": [
              [1704067200000, 100],
              [1704070800000, 100]
            ]
          }
        ]
        """;

        var wasteJson = """{ "2024-01-01": 5 }""";

        var svc = new CalculationService(NullLogger<CalculationService>.Instance);

        var resultJson = svc.CaluculateQuality(producedUnitsJson, wasteJson);
        var dict = JsonSerializer.Deserialize<Dictionary<string, double>>(resultJson);

        Assert.NotNull(dict);
        Assert.Equal(0.0, dict!["2024-01-01"]);
    }

      [Fact]
    public void CaluculateQuality_missing_waste()
    {
        var producedUnitsJson = """
        [
          {
            "values": [
              [1704067200000, 100],
              [1704070800000, 120]
            ]
          }
        ]
        """;

        var wasteJson = """{}""";

        var svc = new CalculationService(NullLogger<CalculationService>.Instance);

        var resultJson = svc.CaluculateQuality(producedUnitsJson, wasteJson);
        var dict = JsonSerializer.Deserialize<Dictionary<string, double>>(resultJson);

        Assert.NotNull(dict);
        Assert.Equal(100.0, dict!["2024-01-01"]);
    }

          [Fact]
    public void CaluculateQuality_missing_Units()
    {
        var producedUnitsJson = """
        [
          {
            "values": [
            ]
          }
        ]
        """;

        var wasteJson = """{ "2024-01-01": 5 }""";

        var svc = new CalculationService(NullLogger<CalculationService>.Instance);

        var resultJson = svc.CaluculateQuality(producedUnitsJson, wasteJson);
        var dict = JsonSerializer.Deserialize<Dictionary<string, double>>(resultJson);

        Assert.NotNull(dict);
        Assert.Equal(0.0, dict!["2024-01-01"]);
    }
    [Fact]
    public void CaluculateQuality_DoesNotThrow_OnInvalidWasteJson()
    {
        var produced = """
        [
          { "values": [ [1704067200000, 100], [1704070800000, 110] ] }
        ]
        """;
        var waste = """NOT JSON""";

        var ex = Record.Exception(() => _svc.CaluculateQuality(produced, waste));
        Assert.Null(ex);

        var dict = AsDict(_svc.CaluculateQuality(produced, waste));
        Assert.Equal(100.00, dict["2024-01-01"]); // waste treated as 0
    }

        [Fact]
    public void CaluculateQuality_TruncatesDecimalWaste_WhenCastingToLong()
    {
        var produced = """
        [
          { "values": [ [1704067200000, 100], [1704070800000, 110] ] }
        ]
        """;
        var waste = """{ "2024-01-01": 2.9 }"""; // becomes 2

        var dict = AsDict(_svc.CaluculateQuality(produced, waste));

        Assert.Equal(80.00, dict["2024-01-01"]);
    }

    [Fact]
    public void CaluculateQuality_RoundsToTwoDecimals()
    {
        var produced = """
        [
          { "values": [ [1704067200000, 100], [1704070800000, 103] ] }
        ]
        """;
        var waste = """{ "2024-01-01": 1 }""";
        // actualUnits=3, waste=1 => (2/3)*100=66.666.. => 66.67

        var dict = AsDict(_svc.CaluculateQuality(produced, waste));

        Assert.Equal(66.67, dict["2024-01-01"]);
    }

    [Fact]
    public void CaluculateQuality_HandlesMultipleDays()
    {
        long d1a = DateTimeOffset.Parse("2024-01-01T00:00:00Z").ToUnixTimeMilliseconds();
        long d1b = DateTimeOffset.Parse("2024-01-01T01:00:00Z").ToUnixTimeMilliseconds();
        long d2a = DateTimeOffset.Parse("2024-01-02T00:00:00Z").ToUnixTimeMilliseconds();
        long d2b = DateTimeOffset.Parse("2024-01-02T01:00:00Z").ToUnixTimeMilliseconds();

        var produced =
        "[{\"values\":[" +
        $"[{d1a},100],[{d1b},110]," +
        $"[{d2a},200],[{d2b},230]" +
        "]}]";

        var waste = """{ "2024-01-01": 2 }""";

        var dict = AsDict(_svc.CaluculateQuality(produced, waste));

        Assert.Equal(80.00, dict["2024-01-01"]);
        Assert.Equal(100.00, dict["2024-01-02"]);
    }

// Tests for CaluculateDelivery
    private static string BuildSeries(params (long ts, long val)[] values)
    {
        var inner = string.Join(",", values.Select(v => $"[{v.ts},{v.val}]"));
        return $"[{{\"values\":[{inner}]}}]";
    }

    [Fact]
    public void CaluculateDelivery_ReturnsExpectedEfficiency_HappyPath()
    {
        long d1a = DateTimeOffset.Parse("2024-01-01T00:00:00Z").ToUnixTimeMilliseconds();
        long d1b = DateTimeOffset.Parse("2024-01-01T01:00:00Z").ToUnixTimeMilliseconds();

        var produced = BuildSeries((d1a, 100), (d1b, 110)); 
        var maxSpeed = BuildSeries((d1a, 1), (d1b, 1));

        var dict = AsDict(_svc.CaluculateDelivery(produced, maxSpeed));

        Assert.Equal(0.69, dict["2024-01-01"]);
    }

    [Fact]
    public void CaluculateDelivery_Returns0_WhenMaxSpeedIsZero()
    {
        long d = DateTimeOffset.Parse("2024-01-01T00:00:00Z").ToUnixTimeMilliseconds();

        var produced = BuildSeries((d, 100), (d + 3600000, 200)); // diff = 100
        var maxSpeed = BuildSeries((d, 0), (d + 3600000, 0));     // avg = 0

        var dict = AsDict(_svc.CaluculateDelivery(produced, maxSpeed));

        Assert.Equal(0.0, dict["2024-01-01"]);
    }

    [Fact]
    public void CaluculateDelivery_Returns0_WhenMaxSpeedMissing()
    {
        long d = DateTimeOffset.Parse("2024-01-01T00:00:00Z").ToUnixTimeMilliseconds();

        var produced = BuildSeries((d, 100), (d + 3600000, 200));
        var maxSpeed = BuildSeries();

        var dict = AsDict(_svc.CaluculateDelivery(produced, maxSpeed));

        Assert.Equal(0.0, dict["2024-01-01"]);
    }

    [Fact]
    public void CaluculateDelivery_IncludesDateFromMaxSpeed_WhenProducedMissing()
    {
        long d = DateTimeOffset.Parse("2024-01-01T00:00:00Z").ToUnixTimeMilliseconds();

        var produced = BuildSeries(); // empty
        var maxSpeed = BuildSeries((d, 2), (d + 3600000, 2));

        var dict = AsDict(_svc.CaluculateDelivery(produced, maxSpeed));

        Assert.True(dict.ContainsKey("2024-01-01"));
        Assert.Equal(0.0, dict["2024-01-01"]);
    }

    [Fact]
    public void CaluculateDelivery_HandlesMultipleDays()
    {
        long d1 = DateTimeOffset.Parse("2024-01-01T00:00:00Z").ToUnixTimeMilliseconds();
        long d2 = DateTimeOffset.Parse("2024-01-02T00:00:00Z").ToUnixTimeMilliseconds();

        var produced = BuildSeries(
            (d1, 100), (d1 + 3600000, 110),   // diff = 10
            (d2, 200), (d2 + 3600000, 230)    // diff = 30
        );

        var maxSpeed = BuildSeries(
            (d1, 1), (d1 + 3600000, 1),       // potential = 1440
            (d2, 2), (d2 + 3600000, 2)        // potential = 2880
        );

        var dict = AsDict(_svc.CaluculateDelivery(produced, maxSpeed));

        Assert.Equal(0.69, dict["2024-01-01"]); // (10 / 1440)*100
        Assert.Equal(1.04, dict["2024-01-02"]); // (30 / 2880)*100
    }
}
