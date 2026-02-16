using System.Net.Http.Headers;
using System.Text.Json;

namespace Api.Services {

    public class ConnectitudeApiService
    {
        private readonly HttpClient _httpClient;
        private readonly ILogger<ConnectitudeApiService> _logger;
        private const string BaseUrl = "https://portal.connectitude.com/api/v1";

        public ConnectitudeApiService(HttpClient httpClient, ILogger<ConnectitudeApiService> logger)
        {
            _httpClient = httpClient;
            _logger = logger;
        }

        public async Task<string> GetValuesJson(DateTime from, DateTime to, string apiKey, string apiSecret, string nodeid, string tagId)
        {
            var url =
                $"{BaseUrl}/values?from={from:yyyy-MM-ddTHH:mm:ssZ}" +
                $"&to={to:yyyy-MM-ddTHH:mm:ssZ}" +
                $"&nodeid={nodeid}" +
                $"&tagId={tagId}" +
                $"&sampleRateStrategy=2";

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

        public async Task<string> GetTagIdByName(string apiKey, string apiSecret, string nodeid, string targetName)
        {
             var url =
                $"{BaseUrl}/tags" +
                $"?nodeid={nodeid}";

            var request = CreateRequest(HttpMethod.Get, url, apiKey, apiSecret);

            using var httpClient = new HttpClient();

            var response = await httpClient.SendAsync(request);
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

        public async Task<string> GetMaxSpeed(DateTime from, DateTime to, string apiKey, string apiSecret, string nodeid, string tagId)
        {
            var url =
                $"{BaseUrl}/values?from={from:yyyy-MM-ddTHH:mm:ssZ}" +
                $"&to={to:yyyy-MM-ddTHH:mm:ssZ}" +
                $"&nodeid={nodeid}" +
                $"&tagId={tagId}" +
                $"&sampleRateStrategy=2";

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


        private HttpRequestMessage CreateRequest(HttpMethod method, string url, string apiKey, string apiSecret)
        {
            var request = new HttpRequestMessage(method, url);
            request.Headers.Add("apikey", apiKey);
            request.Headers.Add("apisecret", apiSecret);
            request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
            return request;
        }
    }
}
