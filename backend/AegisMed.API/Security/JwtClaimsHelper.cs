using System.Security.Claims;

namespace AegisMed.API.Security;

/// <summary>
/// Shared JWT claim extraction and module/hospital-tenant authorization helpers
/// for Quality (NSI, IGD, PDSA, CAPA, Overview) controllers.
/// </summary>
public static class JwtClaimsHelper
{
    public static Guid? GetUserId(ClaimsPrincipal user)
    {
        var raw = user.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return Guid.TryParse(raw, out var id) ? id : null;
    }

    public static string GetRoleName(ClaimsPrincipal user) =>
        user.FindFirst(ClaimTypes.Role)?.Value ?? string.Empty;

    public static string GetModuleGroup(ClaimsPrincipal user) =>
        user.FindFirst("ModuleGroup")?.Value ?? "QUALITY";

    public static string GetRoleScope(ClaimsPrincipal user) =>
        user.FindFirst("RoleScope")?.Value ?? string.Empty;

    public static Guid? GetHospitalSiteId(ClaimsPrincipal user)
    {
        var raw = user.FindFirst("HospitalSiteId")?.Value;
        return Guid.TryParse(raw, out var id) ? id : null;
    }

    public static bool IsAdmin(ClaimsPrincipal user) =>
        GetRoleName(user).Equals("Admin", StringComparison.OrdinalIgnoreCase);

    public static bool HasQualityAccess(ClaimsPrincipal user)
    {
        if (IsAdmin(user)) return true;
        var grp = GetModuleGroup(user);
        return grp.Equals("QUALITY", StringComparison.OrdinalIgnoreCase) ||
               grp.Equals("ALL", StringComparison.OrdinalIgnoreCase);
    }

    public static bool IsCorporateQuality(ClaimsPrincipal user)
    {
        if (IsAdmin(user)) return true;
        var role = GetRoleName(user);
        var scope = GetRoleScope(user);
        return role.Equals("NQCorp", StringComparison.OrdinalIgnoreCase) ||
               scope.Equals("Corporate", StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>
    /// Corporate Quality / Admin may filter by requestedSiteId or view all sites (null);
    /// Hospital/Unit users are strictly scoped to their own HospitalSiteId.
    /// </summary>
    public static Guid? ResolveEffectiveQualitySiteId(ClaimsPrincipal user, Guid? requestedSiteId)
    {
        if (IsCorporateQuality(user)) return requestedSiteId;
        return GetHospitalSiteId(user) ?? Guid.Empty;
    }

    public static bool CanAccessQualitySite(ClaimsPrincipal user, Guid? targetSiteId)
    {
        if (IsCorporateQuality(user)) return true;
        var currentSite = GetHospitalSiteId(user);
        return currentSite.HasValue && targetSiteId.HasValue && currentSite.Value == targetSiteId.Value;
    }
}
