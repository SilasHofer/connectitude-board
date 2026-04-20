namespace Api.Repositories;

public interface IWidgetStateRepository
{
    Task<string?> GetAsync(string boardId, string widgetId);
    Task SaveAsync(string boardId, string widgetId, string json);
    Task DeleteAsync(string boardId, string widgetId);
}
