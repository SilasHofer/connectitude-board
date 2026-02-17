using System.Net.Http.Headers;
using System.Text.Json;
using System;

namespace Api.Services {

    public class ConnectitudeApiService
    {
        private readonly HttpClient _httpClient;
        private readonly ILogger<ConnectitudeApiService> _logger;
        private static readonly string BaseUrl = Environment.GetEnvironmentVariable("API_BASE_URL")
        ?? "https://portal.connectitude.com/api/v1";

        public ConnectitudeApiService(HttpClient httpClient, ILogger<ConnectitudeApiService> logger)
        {
            _httpClient = httpClient;
            _logger = logger;
        }

        public async Task<string?> GetTagIdByName(string apiKey, string apiSecret, string nodeid, string targetName)
        {
             var url =
                $"{BaseUrl}/tags" +
                $"?nodeid={nodeid}";

            var request = CreateRequest(HttpMethod.Get, url, apiKey, apiSecret);

            var response = await _httpClient.SendAsync(request);
            var content = await response.Content.ReadAsStringAsync();

            using var doc = JsonDocument.Parse(content);

            foreach (var element in doc.RootElement.EnumerateArray())
            {
                var name = element.GetProperty("name").GetString();

                if (!string.IsNullOrEmpty(name) &&
                    name.StartsWith(targetName, StringComparison.OrdinalIgnoreCase))
                {
                    return element.GetProperty("id").GetString();
                }
            }

            return null;
        }
        public Tuple<decimal, int> TotalWasteGetter(string content)
        {
            var wasteData = JsonSerializer.Deserialize<List<WasteEventGroup>>(content, new JsonSerializerOptions 
            { 
                PropertyNameCaseInsensitive = true 
            });

            decimal totalWaste = 0;
            int eventCount = 0;

            if (wasteData != null)
            {
                foreach (var group in wasteData)
                {
                    if (group.Events != null)
                    {
                        foreach (var evt in group.Events)
                        {
                            if (decimal.TryParse(evt.Value, out decimal wasteValue))
                            {
                                totalWaste += wasteValue;
                                eventCount++;
                            }
                        }
                    }
                }
            }
    
            return new Tuple<decimal, int>(totalWaste, eventCount);
        }


        private HttpRequestMessage CreateRequest(HttpMethod method, string url, string apiKey, string apiSecret)
        {
            var request = new HttpRequestMessage(method, url);
            request.Headers.Add("apikey", apiKey);
            request.Headers.Add("apisecret", apiSecret);
            request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
            return request;
        }

        public async Task<string> MakeApiReqest(string apiKey, string apiSecret, string url)
        {


            var request = CreateRequest(HttpMethod.Get, url, apiKey, apiSecret);

            var response = await _httpClient.SendAsync(request);
            var content = await response.Content.ReadAsStringAsync();

            if (!response.IsSuccessStatusCode)
            {
                _logger.LogError("Connectitude API error {Status}: {Content}", response.StatusCode, content);
                throw new Exception($"Connectitude API error: {response.StatusCode}");
            }

            return content;
        }
    }
}

public class WasteEventGroup
{
    public EventConfig? EventConfig { get; set; }
    public List<WasteEvent>? Events { get; set; }
    public int NodeId { get; set; }
}

public class EventConfig
{
    public string? Id { get; set; }
    public string? Name { get; set; }
    public string? Type { get; set; }
}

public class WasteEvent
{
    public string? Id { get; set; }
    public DateTime? CreatedTime { get; set; }
    public DateTime? ClassifiedTime { get; set; }
    public string? EventConfigId { get; set; }
    public string? LossTreeNodeId { get; set; }
    public string? Value { get; set; }
}
