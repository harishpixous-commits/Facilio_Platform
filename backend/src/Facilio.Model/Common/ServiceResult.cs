namespace Facilio.Model.Common;

/// <summary>Result of a business operation; controllers translate the code to HTTP.</summary>
public class ServiceResult
{
    public bool Ok { get; init; }
    public string? Code { get; init; }
    public string? Message { get; init; }
    public IDictionary<string, string>? FieldErrors { get; init; }
    public int? Status { get; init; }

    public static ServiceResult Success() => new() { Ok = true };

    public static ServiceResult Fail(string code, string message, int status = 400,
        IDictionary<string, string>? fieldErrors = null) =>
        new() { Ok = false, Code = code, Message = message, Status = status, FieldErrors = fieldErrors };
}

public sealed class ServiceResult<T> : ServiceResult
{
    public T? Value { get; init; }

    public static ServiceResult<T> Success(T value) => new() { Ok = true, Value = value };

    public static new ServiceResult<T> Fail(string code, string message, int status = 400,
        IDictionary<string, string>? fieldErrors = null) =>
        new() { Ok = false, Code = code, Message = message, Status = status, FieldErrors = fieldErrors };
}
