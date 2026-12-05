using AegisMed.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace AegisMed.API.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class AuditLogsController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public AuditLogsController(ApplicationDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetLogs(
        [FromQuery] string? module,
        [FromQuery] string? action,
        [FromQuery] string? search,
        [FromQuery] int limit = 150)
    {
        var role = User.FindFirst(ClaimTypes.Role)?.Value ?? "";
        if (!role.Equals("Admin", StringComparison.OrdinalIgnoreCase))
            return StatusCode(403, new { message = "Hanya System Administrator yang dapat melihat Audit Log." });

        limit = Math.Clamp(limit, 1, 500);

        var query = _context.AuditLogs.AsQueryable();
        if (!string.IsNullOrWhiteSpace(module)) query = query.Where(a => a.Module == module.Trim().ToUpper());
        if (!string.IsNullOrWhiteSpace(action)) query = query.Where(a => a.Action == action.Trim().ToUpper());
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLower();
            query = query.Where(a =>
                a.UserName.ToLower().Contains(s) ||
                a.Summary.ToLower().Contains(s) ||
                a.EntityName.ToLower().Contains(s));
        }

        var logs = await query
            .OrderByDescending(a => a.Timestamp)
            .Take(limit)
            .ToListAsync();

        return Ok(logs);
    }
}
