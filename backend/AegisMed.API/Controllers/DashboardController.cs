using AegisMed.API.Security;
using AegisMed.Core.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AegisMed.API.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class DashboardController : ControllerBase
{
    private readonly IDashboardService _dashboardService;

    public DashboardController(IDashboardService dashboardService)
    {
        _dashboardService = dashboardService;
    }

    [HttpGet]
    public async Task<IActionResult> GetDashboardData([FromQuery] string? siteId, [FromQuery] System.DateTime? startDate, [FromQuery] System.DateTime? endDate)
    {
        if (!JwtClaimsHelper.HasQualityAccess(User))
            return Forbid();

        Guid? parsedSiteId = null;
        if (!string.IsNullOrWhiteSpace(siteId) && Guid.TryParse(siteId, out var g))
        {
            parsedSiteId = g;
        }

        var effectiveSiteId = JwtClaimsHelper.ResolveEffectiveQualitySiteId(User, parsedSiteId);
        var data = await _dashboardService.GetDashboardDataAsync(effectiveSiteId, startDate, endDate);
        return Ok(data);
    }
}
