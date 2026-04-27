using Microsoft.AspNetCore.Mvc;
using System.Text.Json;
namespace Api.Services
{

    public class CalculationService
    {
        private readonly ILogger<CalculationService> _logger;

        public CalculationService(ILogger<CalculationService> logger)
        {
            _logger = logger;
        }

        public string CalculateWaste(string content)
        {

            var wasteData = JsonSerializer.Deserialize<List<WasteEventGroup>>(content, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            });

            var wasteByDay = new Dictionary<DateTime, decimal>();

            if (wasteData != null)
            {
                foreach (var group in wasteData)
                {
                    if (group.Events != null)
                    {
                        foreach (var evt in group.Events)
                        {
                            if (evt.CreatedTime.HasValue && decimal.TryParse(evt.Value, out decimal wasteValue))
                            {
                                var date = evt.CreatedTime.Value.Date;
                                if (wasteByDay.ContainsKey(date))
                                    wasteByDay[date] += wasteValue;
                                else
                                    wasteByDay[date] = wasteValue;
                            }
                        }
                    }
                }
            }

            var dailyWaste = new Dictionary<string, decimal>();
            if (wasteByDay.Count > 0)
            {
                var firstWasteDate = wasteByDay.Keys.Min();
                var minDate = new DateTime(firstWasteDate.Year, firstWasteDate.Month, 1);
                var lastDayInMonth = new DateTime(firstWasteDate.Year, firstWasteDate.Month, DateTime.DaysInMonth(firstWasteDate.Year, firstWasteDate.Month));
                var maxDate = lastDayInMonth > DateTime.Today ? DateTime.Today : lastDayInMonth;

                for (var date = minDate; date <= maxDate; date = date.AddDays(1))
                {
                    var dateStr = date.ToString("yyyy-MM-dd");
                    var waste = wasteByDay.ContainsKey(date) ? wasteByDay[date] : 0;

                    dailyWaste[dateStr] = waste;
                }
            }

            return JsonSerializer.Serialize(dailyWaste);
        }


        public string CalculateCost(string content)
        {
            decimal wasteThreshold = 2000m;
            var costByDay = new Dictionary<string, decimal>();

            using var doc = JsonDocument.Parse(content);

            foreach (var property in doc.RootElement.EnumerateObject())
            {
                string date = property.Name;
                decimal wasteAmount = property.Value.GetDecimal();

                decimal cost = wasteAmount < wasteThreshold ? 100m : 0m;

                costByDay[date] = cost;
            }

            return JsonSerializer.Serialize(costByDay);
        }

        public string CaluculateQuality(string producdeUnits, string waste)
        {
            var producdeUnitsValues = ProcessJson(producdeUnits, values =>
            {
                var list = values.ToList();
                return list.Last() - list.First();
            });

            var wastValues = new Dictionary<string, long>();
            try
            {
                var wastDict = JsonSerializer.Deserialize<Dictionary<string, decimal>>(waste);
                if (wastDict != null)
                {
                    foreach (var kvp in wastDict)
                    {
                        wastValues[kvp.Key] = (long)kvp.Value;
                    }
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error parsing waste dictionary");
            }

            var finalResult = producdeUnitsValues.Keys.Union(wastValues.Keys)
                .ToDictionary(
                    date => date,
                    date =>
                    {
                        double actualUnits = producdeUnitsValues.ContainsKey(date) ? producdeUnitsValues[date] : 0;
                        double wastperday = wastValues.ContainsKey(date) ? wastValues[date] : 0;

                        double quality = actualUnits > 0 ? ((actualUnits - wastperday) / actualUnits) * 100 : 0;

                        return Math.Round(quality, 2);
                    }
                );

            return JsonSerializer.Serialize(finalResult, new JsonSerializerOptions { WriteIndented = true });
        }

        public string CaluculateDelivery(string producdeUnits, string maxSpeed)
        {
            var producdeUnitsValues = ProcessJson(producdeUnits, values =>
            {
                var list = values.ToList();
                return list.Last() - list.First();
            });

            var maxSpeedValues = ProcessJson(maxSpeed, values =>
            {
                return (long)values.Average();
            });

            var finalResult = producdeUnitsValues.Keys.Union(maxSpeedValues.Keys)
                .ToDictionary(
                    date => date,
                    date =>
                    {
                        double actualUnits = producdeUnitsValues.ContainsKey(date) ? producdeUnitsValues[date] : 0;
                        double maxSpeedPerMin = maxSpeedValues.ContainsKey(date) ? maxSpeedValues[date] : 0;

                        double potentialMaxUnits = maxSpeedPerMin * 60 * 24;

                        if (potentialMaxUnits <= 0) return 0.0;


                        double efficiency = actualUnits / potentialMaxUnits * 100;


                        return Math.Round(efficiency, 2);
                    }
                );

            return JsonSerializer.Serialize(finalResult, new JsonSerializerOptions { WriteIndented = true });
        }

        public long CalculateProducedUnits(string json)
        {
            using var doc = JsonDocument.Parse(json);

            var firstSeries = doc.RootElement.EnumerateArray().FirstOrDefault();

            if (firstSeries.ValueKind == JsonValueKind.Undefined)
                return 0;

            var values = firstSeries.GetProperty("values");
            var len = values.GetArrayLength();

            if (len < 2)
                return 0;

            var firstAmount = values[0][1].GetInt64();
            var lastAmount = values[len - 1][1].GetInt64();

            return lastAmount - firstAmount;
        }

        public Dictionary<string, long> ProcessJson(string json, Func<IEnumerable<long>, long> calculation)
        {
            using var doc = JsonDocument.Parse(json);
            var firstSeries = doc.RootElement.EnumerateArray().FirstOrDefault();
            if (firstSeries.ValueKind == JsonValueKind.Undefined) return new Dictionary<string, long>();

            return firstSeries.GetProperty("values").EnumerateArray()
                .Select(v => new
                {
                    Date = DateTimeOffset.FromUnixTimeMilliseconds(v[0].GetInt64()).Date.ToString("yyyy-MM-dd"),
                    Val = v[1].ValueKind == JsonValueKind.Number ? v[1].GetInt64() : (long?)null
                })
                .Where(x => x.Val.HasValue)
                .GroupBy(x => x.Date)
                .ToDictionary(g => g.Key, g => calculation(g.Select(x => x.Val ?? 0)));
        }
    }
}