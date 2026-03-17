namespace Api.Models
{
    public interface ISqcdpWidget
    {
        int CompanyId { get; set; }
        bool Exists { get; set; }
        string? Comments { get; set; }
    }
}
