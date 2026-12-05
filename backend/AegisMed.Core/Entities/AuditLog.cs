using System;

namespace AegisMed.Core.Entities;

/// <summary>
/// Centralized audit log for security & accountability (LOGIN, CREATE, UPDATE, DELETE).
/// </summary>
public class AuditLog
{
    public Guid Id { get; set; }
    public Guid? UserId { get; set; }
    public string UserName { get; set; } = string.Empty;
    public string RoleName { get; set; } = string.Empty;
    public Guid? HospitalSiteId { get; set; }
    public string Module { get; set; } = string.Empty;      // "AUTH", "COE", "NSI", "IGD", "USERS"
    public string Action { get; set; } = string.Empty;      // "LOGIN", "CREATE", "UPDATE", "DELETE"
    public string EntityName { get; set; } = string.Empty;  // e.g., "CoePatientCase", "CoeCenter"
    public string EntityId { get; set; } = string.Empty;
    public string Summary { get; set; } = string.Empty;
    public string IpAddress { get; set; } = string.Empty;
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
}
