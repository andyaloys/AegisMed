using AegisMed.Core.Entities;
using AegisMed.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;

namespace AegisMed.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly ApplicationDbContext _context;
    private readonly IConfiguration _configuration;

    public AuthController(ApplicationDbContext context, IConfiguration configuration)
    {
        _context = context;
        _configuration = configuration;
    }

    public class LoginRequest
    {
        public string Username { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;
    }

    public class LoginResponse
    {
        public string Token { get; set; } = string.Empty;
        public UserProfileDto User { get; set; } = null!;
    }

    public class UserProfileDto
    {
        public Guid Id { get; set; }
        public string FullName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string Username { get; set; } = string.Empty;
        public string RoleName { get; set; } = string.Empty;
        public string RoleDisplayName { get; set; } = string.Empty;
        public string RoleScope { get; set; } = string.Empty;
        public int RoleLevel { get; set; }
        public string ModuleGroup { get; set; } = "QUALITY";
        public string PermissionsJson { get; set; } = "{}";
        public Guid HospitalSiteId { get; set; }
        public string HospitalSiteName { get; set; } = string.Empty;
        public string HospitalSiteCode { get; set; } = string.Empty;
        public Guid? HospitalUnitId { get; set; }
        public string? HospitalUnitName { get; set; }
        public string? HospitalUnitCode { get; set; }
    }

    [AllowAnonymous]
    [HttpPost("login")]
    [EnableRateLimiting("LoginPolicy")]
    public async Task<ActionResult<LoginResponse>> Login([FromBody] LoginRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Username) || string.IsNullOrWhiteSpace(request.Password))
            return BadRequest(new { message = "Username dan password wajib diisi." });

        var normalized = request.Username.Trim().ToLower();
        var user = await _context.AppUsers
            .Include(u => u.Role)
            .Include(u => u.HospitalSite)
            .Include(u => u.HospitalUnit)
            .FirstOrDefaultAsync(u => u.Username.ToLower() == normalized || u.Email.ToLower() == normalized);

        if (user == null || !user.IsActive)
        {
            var attempted = request.Username.Trim();
            if (attempted.Length > 64) attempted = attempted[..64];
            _context.AuditLogs.Add(new AuditLog
            {
                Id = Guid.NewGuid(),
                UserId = user?.Id,
                UserName = user?.FullName ?? attempted,
                RoleName = user?.Role?.Name ?? "",
                HospitalSiteId = user?.HospitalSiteId,
                Module = "AUTH",
                Action = "LOGIN_FAILED",
                EntityName = "AppUser",
                EntityId = user?.Id.ToString() ?? "",
                Summary = user == null
                    ? $"Gagal login: username/email '{attempted}' tidak ditemukan."
                    : $"Gagal login: akun '{user.Username}' tidak aktif.",
                IpAddress = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "",
                Timestamp = DateTime.UtcNow
            });
            await _context.SaveChangesAsync();
            return Unauthorized(new { message = "Username atau password salah." });
        }

        bool isPasswordValid = false;
        try
        {
            isPasswordValid = BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash);
        }
        catch
        {
            isPasswordValid = false;
        }

        if (!isPasswordValid)
        {
            _context.AuditLogs.Add(new AuditLog
            {
                Id = Guid.NewGuid(),
                UserId = user.Id,
                UserName = user.FullName,
                RoleName = user.Role?.Name ?? "",
                HospitalSiteId = user.HospitalSiteId,
                Module = "AUTH",
                Action = "LOGIN_FAILED",
                EntityName = "AppUser",
                EntityId = user.Id.ToString(),
                Summary = $"Gagal login untuk user {user.Username}: password salah.",
                IpAddress = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "",
                Timestamp = DateTime.UtcNow
            });
            await _context.SaveChangesAsync();
            return Unauthorized(new { message = "Username atau password salah." });
        }

        user.LastLoginDate = DateTime.UtcNow;

        _context.AuditLogs.Add(new AuditLog
        {
            Id = Guid.NewGuid(),
            UserId = user.Id,
            UserName = user.FullName,
            RoleName = user.Role?.Name ?? "",
            HospitalSiteId = user.HospitalSiteId,
            Module = "AUTH",
            Action = "LOGIN",
            EntityName = "AppUser",
            EntityId = user.Id.ToString(),
            Summary = $"User {user.Username} ({user.Role?.DisplayName}) berhasil login.",
            IpAddress = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "",
            Timestamp = DateTime.UtcNow
        });

        await _context.SaveChangesAsync();

        var token = GenerateJwtToken(user);
        var profile = MapToProfileDto(user);

        return Ok(new LoginResponse { Token = token, User = profile });
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<ActionResult<UserProfileDto>> GetCurrentUser()
    {
        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(userIdClaim) || !Guid.TryParse(userIdClaim, out var userId))
            return Unauthorized();

        var user = await _context.AppUsers
            .Include(u => u.Role)
            .Include(u => u.HospitalSite)
            .Include(u => u.HospitalUnit)
            .FirstOrDefaultAsync(u => u.Id == userId && u.IsActive);

        if (user == null) return Unauthorized();
        return Ok(MapToProfileDto(user));
    }

    [HttpPost("change-password")]
    [Authorize]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordDto dto)
    {
        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(userIdClaim) || !Guid.TryParse(userIdClaim, out var userId))
            return Unauthorized();

        if (string.IsNullOrWhiteSpace(dto.CurrentPassword) || string.IsNullOrWhiteSpace(dto.NewPassword))
            return BadRequest(new { message = "Password lama dan password baru wajib diisi." });

        if (dto.NewPassword.Length < 6)
            return BadRequest(new { message = "Password baru minimal 6 karakter." });

        var user = await _context.AppUsers.FindAsync(userId);
        if (user == null || !user.IsActive) return Unauthorized();

        if (!BCrypt.Net.BCrypt.Verify(dto.CurrentPassword, user.PasswordHash))
            return BadRequest(new { message = "Password lama tidak sesuai." });

        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.NewPassword);
        await _context.SaveChangesAsync();

        return Ok(new { message = "Password berhasil diubah. Silakan login ulang." });
    }

    public class ChangePasswordDto
    {
        public string CurrentPassword { get; set; } = string.Empty;
        public string NewPassword { get; set; } = string.Empty;
    }

    private string GenerateJwtToken(AppUser user)
    {
        var jwtKey = _configuration["Jwt:Key"]
            ?? throw new InvalidOperationException("JWT Key tidak dikonfigurasi.");
        var jwtIssuer = _configuration["Jwt:Issuer"] ?? "AegisMedAPI";
        var jwtAudience = _configuration["Jwt:Audience"] ?? "AegisMedClients";
        var expiryHours = int.TryParse(_configuration["Jwt:ExpiryHours"], out var h) ? h : 1;

        var claims = new List<Claim>
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Name, user.Username),
            new Claim(ClaimTypes.Email, user.Email),
            new Claim("FullName", user.FullName),
            new Claim(ClaimTypes.Role, user.Role?.Name ?? "User"),
            new Claim("RoleScope", user.Role?.Scope ?? "Unit"),
            new Claim("ModuleGroup", user.Role?.ModuleGroup ?? "QUALITY"),
            new Claim("HospitalSiteId", user.HospitalSiteId.ToString()),
            new Claim("HospitalSiteCode", user.HospitalSite?.Code ?? "")
        };

        if (user.HospitalUnitId.HasValue)
        {
            claims.Add(new Claim("HospitalUnitId", user.HospitalUnitId.Value.ToString()));
            claims.Add(new Claim("HospitalUnitCode", user.HospitalUnit?.Code ?? ""));
        }

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(
            issuer: jwtIssuer,
            audience: jwtAudience,
            claims: claims,
            expires: DateTime.UtcNow.AddHours(expiryHours),
            signingCredentials: creds
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    private static UserProfileDto MapToProfileDto(AppUser user)
    {
        return new UserProfileDto
        {
            Id = user.Id,
            FullName = user.FullName,
            Email = user.Email,
            Username = user.Username,
            RoleName = user.Role?.Name ?? "",
            RoleDisplayName = user.Role?.DisplayName ?? "",
            RoleScope = user.Role?.Scope ?? "",
            RoleLevel = user.Role?.Level ?? 0,
            ModuleGroup = user.Role?.ModuleGroup ?? "QUALITY",
            PermissionsJson = user.Role?.PermissionsJson ?? "{}",
            HospitalSiteId = user.HospitalSiteId,
            HospitalSiteName = user.HospitalSite?.Name ?? "",
            HospitalSiteCode = user.HospitalSite?.Code ?? "",
            HospitalUnitId = user.HospitalUnitId,
            HospitalUnitName = user.HospitalUnit?.Name,
            HospitalUnitCode = user.HospitalUnit?.Code
        };
    }
}
