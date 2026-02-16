// using System.Net;
// using System.Net.Http;
// using System.Text;
// using System.Threading;
// using System.Threading.Tasks;
// using Xunit;

// public class ConnectitudeApiClientTests
// {
//     [Fact]
//     public async Task FetchProduceUnit_Completes_On_404()
//     {
//         var handler = new FakeHttpMessageHandler(new HttpResponseMessage(HttpStatusCode.NotFound));
//         var client = new HttpClient(handler);
//         var api = new ConnectitudeApiClient(client);

//         var result = await api.FetchProduceUnit("key", "secret", "node1", "typeA");
        
//         Assert.NotNull(result);
//     }

//     [Fact]
//     public async Task FetchProduceUnit_Completes_On_ValidJson()
//     {
//         var json = "{ \"id\": 1, \"name\": \"Alice\" }";

//         var handler = new FakeHttpMessageHandler(
//             new HttpResponseMessage(HttpStatusCode.OK)
//             {
//                 Content = new StringContent(json, Encoding.UTF8, "application/json")
//             }
//         );

//         var client = new HttpClient(handler);
//         var api = new ConnectitudeApiClient(client);

//         var result = await api.FetchProduceUnit("key", "secret", "node1", "typeA");
        
//         Assert.NotNull(result);
//     }

//     private class FakeHttpMessageHandler : HttpMessageHandler
//     {
//         private readonly HttpResponseMessage _response;

//         public FakeHttpMessageHandler(HttpResponseMessage response) => _response = response;

//         protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
//             => Task.FromResult(_response);
//     }
// }
