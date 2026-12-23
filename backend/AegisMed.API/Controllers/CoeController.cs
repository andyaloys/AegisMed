using AegisMed.Core.Entities;
using AegisMed.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace AegisMed.API.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class CoeController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    private static readonly string[] OpportunityTypes = new[]
    {
        "Surgery Conversion",
        "Surgery Leakage Recovery",
        "Inpatient Admission Conversion",
        "OPD Follow-Up Conversion",
        "Specialist Referral Conversion",
        "Radiology & Laboratory Conversion",
        "Patient Leakage Recovery",
        "Appointment Attendance",
        "Pending Patient Closure"
    };

    private static readonly HashSet<string> ConversionTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "Surgery Conversion",
        "Inpatient Admission Conversion",
        "OPD Follow-Up Conversion",
        "Specialist Referral Conversion",
        "Radiology & Laboratory Conversion"
    };

    private static readonly HashSet<string> RecoveryTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "Surgery Leakage Recovery",
        "Patient Leakage Recovery"
    };

    public CoeController(ApplicationDbContext context)
    {
        _context = context;
    }

    // ── Claim Helpers ──────────────────────────────────────────────────
    private Guid? CurrentUserId =>
        Guid.TryParse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var id) ? id : null;
    private string CurrentUserFullName => User.FindFirst("FullName")?.Value ?? User.Identity?.Name ?? "System";
    private string CurrentRoleName => User.FindFirst(ClaimTypes.Role)?.Value ?? "";
    private string CurrentRoleScope => User.FindFirst("RoleScope")?.Value ?? "Hospital";
    private string CurrentModuleGroup => User.FindFirst("ModuleGroup")?.Value ?? "QUALITY";
    private Guid? CurrentHospitalSiteId =>
        Guid.TryParse(User.FindFirst("HospitalSiteId")?.Value, out var id) ? id : null;

    private bool HasCoeAccess() =>
        CurrentModuleGroup.Equals("COE", StringComparison.OrdinalIgnoreCase) ||
        CurrentModuleGroup.Equals("ALL", StringComparison.OrdinalIgnoreCase) ||
        CurrentRoleName.Equals("Admin", StringComparison.OrdinalIgnoreCase);

    private bool IsCorporateCoe() =>
        CurrentRoleName.Equals("Admin", StringComparison.OrdinalIgnoreCase) ||
        CurrentRoleScope.Equals("Corporate", StringComparison.OrdinalIgnoreCase);

    private bool CanManageCenters() =>
        CurrentRoleName.Equals("Admin", StringComparison.OrdinalIgnoreCase) ||
        CurrentRoleName.Equals("CoeHeadGroup", StringComparison.OrdinalIgnoreCase);

    private void LogAudit(string action, string entityName, string entityId, string summary, Guid? siteId = null)
    {
        _context.AuditLogs.Add(new AuditLog
        {
            Id = Guid.NewGuid(),
            UserId = CurrentUserId,
            UserName = CurrentUserFullName,
            RoleName = CurrentRoleName,
            HospitalSiteId = siteId ?? CurrentHospitalSiteId,
            Module = "COE",
            Action = action,
            EntityName = entityName,
            EntityId = entityId,
            Summary = summary,
            IpAddress = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "",
            Timestamp = DateTime.UtcNow
        });
    }

    private static int? CalculateAge(DateTime? dob)
    {
        if (!dob.HasValue) return null;
        var today = DateTime.UtcNow.Date;
        var age = today.Year - dob.Value.Year;
        if (dob.Value.Date > today.AddYears(-age)) age--;
        return age < 0 ? 0 : age;
    }

    /// <summary>Generate CaseCode untuk follow-up: {rootCode}/FU{n} — selalu dari root kasus utama.</summary>
    private async Task<(string fuCode, Guid rootCaseId)> GenerateFollowUpCode(CoePatientCase parentCase)
    {
        // Pastikan selalu dari root (kasus utama), bukan dari sesama follow-up
        var rootCase = parentCase.ParentCaseId == null
            ? parentCase
            : await _context.CoePatientCases.FindAsync(parentCase.ParentCaseId) ?? parentCase;

        var existingFuCount = await _context.CoePatientCases
            .CountAsync(c => c.ParentCaseId == rootCase.Id);

        var rootBase = rootCase.CaseCode.Contains('/') ? rootCase.CaseCode.Split('/')[0] : rootCase.CaseCode;
        return ($"{rootBase}/FU{existingFuCount + 1}", rootCase.Id);
    }

    private CoePatientCase BuildFollowUpRecord(CoePatientCase source, Guid rootCaseId, string fuCode, DateTime scheduledDate)
    {
        return new CoePatientCase
        {
            Id = Guid.NewGuid(),
            ParentCaseId = rootCaseId,
            CaseCode = fuCode,
            HospitalSiteId = source.HospitalSiteId,
            DateIdentified = scheduledDate,
            PatientName = source.PatientName,
            MedicalRecord = source.MedicalRecord,
            DateOfBirth = source.DateOfBirth,
            Diagnosis = source.Diagnosis,
            DoctorName = source.DoctorName,
            CoeCenterId = source.CoeCenterId,
            PatientNavigator = source.PatientNavigator,
            ReferralSource = source.ReferralSource,
            OpportunityType = source.OpportunityType,
            ServiceDepartment = source.ServiceDepartment,
            AppointmentStatus = "Scheduled",
            Outcome = "Pending",
            CaseStatus = "Open",
            CreatedByUserId = CurrentUserId,
            CreatedByName = CurrentUserFullName,
            CreatedDate = DateTime.UtcNow
        };
    }

    // ══════════════════════════════════════════════════════════════════
    // 1. MASTER REFERENSI CoE CENTERS
    // ══════════════════════════════════════════════════════════════════

    public class CoeCenterDto
    {
        public string Code { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public int SortOrder { get; set; }
        public bool IsActive { get; set; } = true;
    }

    [HttpGet("centers")]
    public async Task<IActionResult> GetCenters([FromQuery] bool includeInactive = false)
    {
        if (!HasCoeAccess()) return Forbid();

        var query = _context.CoeCenters.AsQueryable();
        if (!includeInactive) query = query.Where(c => c.IsActive);

        var centers = await query
            .OrderBy(c => c.SortOrder)
            .ThenBy(c => c.Name)
            .Select(c => new
            {
                c.Id,
                c.Code,
                c.Name,
                c.Description,
                c.SortOrder,
                c.IsActive,
                CaseCount = c.PatientCases.Count
            })
            .ToListAsync();

        return Ok(centers);
    }

    [HttpPost("centers")]
    public async Task<IActionResult> CreateCenter([FromBody] CoeCenterDto dto)
    {
        if (!CanManageCenters())
            return StatusCode(403, new { message = "Hanya Admin atau Head Group CoE yang dapat mengelola master CoE." });

        if (string.IsNullOrWhiteSpace(dto.Code) || string.IsNullOrWhiteSpace(dto.Name))
            return BadRequest(new { message = "Kode dan Nama CoE wajib diisi." });

        var normCode = dto.Code.Trim().ToUpper();
        if (await _context.CoeCenters.AnyAsync(c => c.Code.ToUpper() == normCode))
            return BadRequest(new { message = $"Kode CoE '{normCode}' sudah terdaftar." });

        var center = new CoeCenter
        {
            Id = Guid.NewGuid(),
            Code = normCode,
            Name = dto.Name.Trim(),
            Description = dto.Description?.Trim() ?? "",
            SortOrder = dto.SortOrder,
            IsActive = dto.IsActive,
            CreatedDate = DateTime.UtcNow
        };

        _context.CoeCenters.Add(center);
        LogAudit("CREATE", "CoeCenter", center.Id.ToString(), $"Menambahkan master CoE: {center.Code} - {center.Name}");
        await _context.SaveChangesAsync();

        return Ok(new { message = "Master CoE berhasil ditambahkan.", id = center.Id });
    }

    [HttpPut("centers/{id}")]
    public async Task<IActionResult> UpdateCenter(Guid id, [FromBody] CoeCenterDto dto)
    {
        if (!CanManageCenters())
            return StatusCode(403, new { message = "Hanya Admin atau Head Group CoE yang dapat mengubah master CoE." });

        var center = await _context.CoeCenters.FindAsync(id);
        if (center == null) return NotFound(new { message = "Master CoE tidak ditemukan." });

        var normCode = dto.Code.Trim().ToUpper();
        if (await _context.CoeCenters.AnyAsync(c => c.Code.ToUpper() == normCode && c.Id != id))
            return BadRequest(new { message = $"Kode CoE '{normCode}' sudah digunakan." });

        center.Code = normCode;
        center.Name = dto.Name.Trim();
        center.Description = dto.Description?.Trim() ?? "";
        center.SortOrder = dto.SortOrder;
        center.IsActive = dto.IsActive;

        LogAudit("UPDATE", "CoeCenter", center.Id.ToString(), $"Memperbarui master CoE: {center.Code} - {center.Name} (Active={center.IsActive})");
        await _context.SaveChangesAsync();

        return Ok(new { message = "Master CoE berhasil diperbarui." });
    }

    [HttpDelete("centers/{id}")]
    public async Task<IActionResult> DeleteCenter(Guid id)
    {
        if (!CanManageCenters())
            return StatusCode(403, new { message = "Hanya Admin atau Head Group CoE yang dapat menghapus master CoE." });

        var center = await _context.CoeCenters.FindAsync(id);
        if (center == null) return NotFound(new { message = "Master CoE tidak ditemukan." });

        var hasCases = await _context.CoePatientCases.AnyAsync(c => c.CoeCenterId == id);
        if (hasCases)
        {
            center.IsActive = false;
            LogAudit("UPDATE", "CoeCenter", center.Id.ToString(), $"Menonaktifkan master CoE (masih memiliki data kasus): {center.Code}");
            await _context.SaveChangesAsync();
            return Ok(new { message = "Master CoE dinonaktifkan karena sudah digunakan oleh data kasus." });
        }

        _context.CoeCenters.Remove(center);
        LogAudit("DELETE", "CoeCenter", center.Id.ToString(), $"Menghapus master CoE: {center.Code} - {center.Name}");
        await _context.SaveChangesAsync();
        return Ok(new { message = "Master CoE berhasil dihapus." });
    }

    // ══════════════════════════════════════════════════════════════════
    // 2. PATIENT NAVIGATOR CASE TRACKER (CRUD)
    // ══════════════════════════════════════════════════════════════════

    public class UpsertCoeCaseDto
    {
        public Guid? HospitalSiteId { get; set; }
        public DateTime DateIdentified { get; set; } = DateTime.UtcNow.Date;
        public string PatientName { get; set; } = string.Empty;
        public string MedicalRecord { get; set; } = string.Empty;
        public DateTime? DateOfBirth { get; set; }
        public string Diagnosis { get; set; } = string.Empty;
        public string DoctorName { get; set; } = string.Empty;
        public Guid CoeCenterId { get; set; }
        public string PatientNavigator { get; set; } = string.Empty;
        public string ReferralSource { get; set; } = "Internal";
        public Guid? ReferralSiteId { get; set; }
        public string? ReferralExternalName { get; set; }
        public string OpportunityType { get; set; } = "Surgery Conversion";
        public string ServiceDepartment { get; set; } = string.Empty;
        public DateTime? LastContactDate { get; set; }
        public string AppointmentStatus { get; set; } = "Pending";
        public string Outcome { get; set; } = "Pending";
        public string CaseStatus { get; set; } = "Open";
        public string? ClosureReason { get; set; }
        public DateTime? NextFollowUpDate { get; set; }
        public DateTime? DateClosed { get; set; }
        public string Notes { get; set; } = string.Empty;
    }

    [HttpGet("cases")]
    public async Task<IActionResult> GetCases(
        [FromQuery] Guid? siteId,
        [FromQuery] Guid? coeCenterId,
        [FromQuery] string? opportunityType,
        [FromQuery] string? caseStatus,
        [FromQuery] string? outcome,
        [FromQuery] string? navigator,
        [FromQuery] DateTime? startDate,
        [FromQuery] DateTime? endDate,
        [FromQuery] string? search)
    {
        if (!HasCoeAccess()) return Forbid();

        var query = _context.CoePatientCases
            .Include(c => c.HospitalSite)
            .Include(c => c.CoeCenter)
            .Include(c => c.ReferralSite)
            .Include(c => c.FollowUps)
            .AsQueryable();

        // Enforce hospital-level restriction for non-corporate users (CoeNavigator & CoeDoctor)
        if (!IsCorporateCoe())
        {
            if (!CurrentHospitalSiteId.HasValue) return Forbid();
            query = query.Where(c => c.HospitalSiteId == CurrentHospitalSiteId.Value);
        }
        else if (siteId.HasValue)
        {
            query = query.Where(c => c.HospitalSiteId == siteId.Value);
        }

        if (coeCenterId.HasValue) query = query.Where(c => c.CoeCenterId == coeCenterId.Value);
        if (!string.IsNullOrWhiteSpace(opportunityType)) query = query.Where(c => c.OpportunityType == opportunityType);
        if (!string.IsNullOrWhiteSpace(caseStatus)) query = query.Where(c => c.CaseStatus == caseStatus);
        if (!string.IsNullOrWhiteSpace(outcome)) query = query.Where(c => c.Outcome == outcome);
        if (!string.IsNullOrWhiteSpace(navigator)) query = query.Where(c => c.PatientNavigator.ToLower().Contains(navigator.Trim().ToLower()));
        if (startDate.HasValue) query = query.Where(c => c.DateIdentified >= startDate.Value.Date);
        if (endDate.HasValue) query = query.Where(c => c.DateIdentified <= endDate.Value.Date.AddDays(1).AddTicks(-1));

        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLower();
            query = query.Where(c =>
                c.PatientName.ToLower().Contains(s) ||
                c.MedicalRecord.ToLower().Contains(s) ||
                c.CaseCode.ToLower().Contains(s) ||
                c.Diagnosis.ToLower().Contains(s) ||
                c.DoctorName.ToLower().Contains(s) ||
                c.PatientNavigator.ToLower().Contains(s));
        }

        var rows = await query
            .OrderByDescending(c => c.DateIdentified)
            .ThenByDescending(c => c.CreatedDate)
            .ToListAsync();

        var today = DateTime.UtcNow.Date;
        var result = rows.Select(c => new
        {
            c.Id,
            c.CaseCode,
            c.ParentCaseId,
            IsFollowUpRecord = c.ParentCaseId != null,
            c.HospitalSiteId,
            HospitalSiteName = c.HospitalSite?.Name ?? "",
            HospitalSiteCode = c.HospitalSite?.Code ?? "",
            c.DateIdentified,
            c.PatientName,
            c.MedicalRecord,
            c.DateOfBirth,
            Age = CalculateAge(c.DateOfBirth),
            c.Diagnosis,
            c.DoctorName,
            c.CoeCenterId,
            CoeCenterName = c.CoeCenter?.Name ?? "",
            CoeCenterCode = c.CoeCenter?.Code ?? "",
            c.PatientNavigator,
            c.ReferralSource,
            c.ReferralSiteId,
            ReferralSiteName = c.ReferralSite?.Name,
            c.ReferralExternalName,
            ReferralDisplay = c.ReferralSource == "Internal" && c.ReferralSite != null
                ? $"Internal — {c.ReferralSite.Name}"
                : (c.ReferralSource == "External" && !string.IsNullOrWhiteSpace(c.ReferralExternalName)
                    ? $"External — {c.ReferralExternalName}"
                    : c.ReferralSource),
            c.OpportunityType,
            c.ServiceDepartment,
            c.LastContactDate,
            c.AppointmentStatus,
            c.Outcome,
            c.CaseStatus,
            c.ClosureReason,
            c.NextFollowUpDate,
            IsFollowUpOverdue = c.CaseStatus != "Closed" && c.NextFollowUpDate.HasValue && c.NextFollowUpDate.Value.Date < today,
            c.DateClosed,
            c.Notes,
            c.CreatedByName,
            c.CreatedDate,
            c.UpdatedByName,
            c.UpdatedDate,
            // Follow-up sub-records dari self-referencing (AppointmentStatus == "Scheduled" = aktif)
            NextFollowUp = c.FollowUps
                .Where(f => f.AppointmentStatus == "Scheduled")
                .OrderBy(f => f.DateIdentified)
                .Select(f => new {
                    f.Id,
                    ScheduledDate = f.DateIdentified,
                    f.AppointmentStatus,
                    f.Notes,
                    IsOverdue = f.DateIdentified.Date < today
                })
                .FirstOrDefault(),
            TotalFollowUps = c.FollowUps.Count
        });

        return Ok(result);
    }

    [HttpGet("cases/{id}")]
    public async Task<IActionResult> GetCaseById(Guid id)
    {
        if (!HasCoeAccess()) return Forbid();

        var c = await _context.CoePatientCases
            .Include(x => x.HospitalSite)
            .Include(x => x.CoeCenter)
            .Include(x => x.ReferralSite)
            .FirstOrDefaultAsync(x => x.Id == id);

        if (c == null) return NotFound(new { message = "Data kasus tidak ditemukan." });

        if (!IsCorporateCoe() && c.HospitalSiteId != CurrentHospitalSiteId)
            return StatusCode(403, new { message = "Anda hanya dapat mengakses kasus pada rumah sakit Anda." });

        var today = DateTime.UtcNow.Date;
        return Ok(new
        {
            c.Id,
            c.CaseCode,
            c.HospitalSiteId,
            HospitalSiteName = c.HospitalSite?.Name ?? "",
            HospitalSiteCode = c.HospitalSite?.Code ?? "",
            c.DateIdentified,
            c.PatientName,
            c.MedicalRecord,
            c.DateOfBirth,
            Age = CalculateAge(c.DateOfBirth),
            c.Diagnosis,
            c.DoctorName,
            c.CoeCenterId,
            CoeCenterName = c.CoeCenter?.Name ?? "",
            CoeCenterCode = c.CoeCenter?.Code ?? "",
            c.PatientNavigator,
            c.ReferralSource,
            c.ReferralSiteId,
            ReferralSiteName = c.ReferralSite?.Name,
            c.ReferralExternalName,
            ReferralDisplay = c.ReferralSource == "Internal" && c.ReferralSite != null
                ? $"Internal — {c.ReferralSite.Name}"
                : (c.ReferralSource == "External" && !string.IsNullOrWhiteSpace(c.ReferralExternalName)
                    ? $"External — {c.ReferralExternalName}"
                    : c.ReferralSource),
            c.OpportunityType,
            c.ServiceDepartment,
            c.LastContactDate,
            c.AppointmentStatus,
            c.Outcome,
            c.CaseStatus,
            c.ClosureReason,
            c.NextFollowUpDate,
            IsFollowUpOverdue = c.CaseStatus != "Closed" && c.NextFollowUpDate.HasValue && c.NextFollowUpDate.Value.Date < today,
            c.DateClosed,
            c.Notes,
            c.CreatedByName,
            c.CreatedDate,
            c.UpdatedByName,
            c.UpdatedDate
        });
    }

    [HttpPost("cases")]
    public async Task<IActionResult> CreateCase([FromBody] UpsertCoeCaseDto dto)
    {
        if (!HasCoeAccess()) return Forbid();

        if (string.IsNullOrWhiteSpace(dto.PatientName) || string.IsNullOrWhiteSpace(dto.MedicalRecord))
            return BadRequest(new { message = "Nama Pasien dan Nomor Rekam Medis wajib diisi." });

        var effectiveSiteId = IsCorporateCoe()
            ? (dto.HospitalSiteId ?? CurrentHospitalSiteId ?? Guid.Empty)
            : (CurrentHospitalSiteId ?? Guid.Empty);

        if (effectiveSiteId == Guid.Empty)
            return BadRequest(new { message = "Rumah Sakit wajib dipilih." });

        var site = await _context.HospitalSites.FindAsync(effectiveSiteId);
        if (site == null) return BadRequest(new { message = "Rumah Sakit tidak valid." });

        var center = await _context.CoeCenters.FindAsync(dto.CoeCenterId);
        if (center == null) return BadRequest(new { message = "Pilihan CoE tidak valid." });

        // Generate CaseCode: PN-{SITE}-{yyyyMM}-{seq}
        var monthPrefix = $"PN-{site.Code}-{dto.DateIdentified:yyyyMM}-";
        var existingCount = await _context.CoePatientCases.CountAsync(c => c.CaseCode.StartsWith(monthPrefix));
        var caseCode = $"{monthPrefix}{(existingCount + 1):D3}";

        DateTime? dateClosed = dto.DateClosed;
        if (dto.CaseStatus.Equals("Closed", StringComparison.OrdinalIgnoreCase) && !dateClosed.HasValue)
            dateClosed = DateTime.UtcNow.Date;
        else if (!dto.CaseStatus.Equals("Closed", StringComparison.OrdinalIgnoreCase))
            dateClosed = null;

        var entity = new CoePatientCase
        {
            Id = Guid.NewGuid(),
            CaseCode = caseCode,
            HospitalSiteId = effectiveSiteId,
            DateIdentified = dto.DateIdentified.Date,
            PatientName = dto.PatientName.Trim(),
            MedicalRecord = dto.MedicalRecord.Trim(),
            DateOfBirth = dto.DateOfBirth?.Date,
            Diagnosis = dto.Diagnosis?.Trim() ?? "",
            DoctorName = dto.DoctorName?.Trim() ?? "",
            CoeCenterId = dto.CoeCenterId,
            PatientNavigator = string.IsNullOrWhiteSpace(dto.PatientNavigator) ? CurrentUserFullName : dto.PatientNavigator.Trim(),
            ReferralSource = string.IsNullOrWhiteSpace(dto.ReferralSource) ? "Internal" : dto.ReferralSource.Trim(),
            ReferralSiteId = dto.ReferralSource == "Internal" ? dto.ReferralSiteId : null,
            ReferralExternalName = dto.ReferralSource == "External" ? dto.ReferralExternalName?.Trim() : null,
            OpportunityType = string.IsNullOrWhiteSpace(dto.OpportunityType) ? "Surgery Conversion" : dto.OpportunityType.Trim(),
            ServiceDepartment = dto.ServiceDepartment?.Trim() ?? "",
            LastContactDate = dto.LastContactDate?.Date,
            AppointmentStatus = string.IsNullOrWhiteSpace(dto.AppointmentStatus) ? "Pending" : dto.AppointmentStatus.Trim(),
            Outcome = string.IsNullOrWhiteSpace(dto.Outcome) ? "Pending" : dto.Outcome.Trim(),
            CaseStatus = string.IsNullOrWhiteSpace(dto.CaseStatus) ? "Open" : dto.CaseStatus.Trim(),
            ClosureReason = dto.CaseStatus.Equals("Closed", StringComparison.OrdinalIgnoreCase) ? dto.ClosureReason?.Trim() : null,
            NextFollowUpDate = dto.NextFollowUpDate?.Date,
            DateClosed = dateClosed,
            Notes = dto.Notes?.Trim() ?? "",
            CreatedByUserId = CurrentUserId,
            CreatedByName = CurrentUserFullName,
            CreatedDate = DateTime.UtcNow
        };

        _context.CoePatientCases.Add(entity);
        LogAudit("CREATE", "CoePatientCase", entity.Id.ToString(),
            $"Input kasus CoE {entity.CaseCode} ({center.Name}, {entity.OpportunityType}, RM: {entity.MedicalRecord})",
            effectiveSiteId);

        // Auto-create follow-up sub-record jika NextFollowUpDate diisi dari form input
        if (entity.NextFollowUpDate.HasValue)
        {
            var (fuCode, rootId) = await GenerateFollowUpCode(entity);
            _context.CoePatientCases.Add(BuildFollowUpRecord(entity, rootId, fuCode, entity.NextFollowUpDate.Value));
        }

        await _context.SaveChangesAsync();
        return Ok(new { message = "Kasus Patient Tracker berhasil disimpan.", id = entity.Id, caseCode = entity.CaseCode });
    }

    [HttpPut("cases/{id}")]
    public async Task<IActionResult> UpdateCase(Guid id, [FromBody] UpsertCoeCaseDto dto)
    {
        if (!HasCoeAccess()) return Forbid();

        var entity = await _context.CoePatientCases.FindAsync(id);
        if (entity == null) return NotFound(new { message = "Data kasus tidak ditemukan." });

        if (!IsCorporateCoe() && entity.HospitalSiteId != CurrentHospitalSiteId)
            return StatusCode(403, new { message = "Anda hanya dapat mengubah kasus pada rumah sakit Anda." });

        var oldSummary = $"Status={entity.CaseStatus}, Outcome={entity.Outcome}, Appt={entity.AppointmentStatus}";

        if (IsCorporateCoe() && dto.HospitalSiteId.HasValue && dto.HospitalSiteId.Value != Guid.Empty)
            entity.HospitalSiteId = dto.HospitalSiteId.Value;

        entity.DateIdentified = dto.DateIdentified.Date;
        entity.PatientName = dto.PatientName.Trim();
        entity.MedicalRecord = dto.MedicalRecord.Trim();
        entity.DateOfBirth = dto.DateOfBirth?.Date;
        entity.Diagnosis = dto.Diagnosis?.Trim() ?? "";
        entity.DoctorName = dto.DoctorName?.Trim() ?? "";
        entity.CoeCenterId = dto.CoeCenterId;
        entity.PatientNavigator = dto.PatientNavigator?.Trim() ?? entity.PatientNavigator;
        entity.ReferralSource = string.IsNullOrWhiteSpace(dto.ReferralSource) ? "Internal" : dto.ReferralSource.Trim();
        entity.ReferralSiteId = dto.ReferralSource == "Internal" ? dto.ReferralSiteId : null;
        entity.ReferralExternalName = dto.ReferralSource == "External" ? dto.ReferralExternalName?.Trim() : null;
        entity.OpportunityType = dto.OpportunityType.Trim();
        entity.ServiceDepartment = dto.ServiceDepartment?.Trim() ?? "";
        entity.LastContactDate = dto.LastContactDate?.Date;
        entity.AppointmentStatus = dto.AppointmentStatus.Trim();
        entity.Outcome = dto.Outcome.Trim();
        entity.CaseStatus = dto.CaseStatus.Trim();

        if (entity.CaseStatus.Equals("Closed", StringComparison.OrdinalIgnoreCase))
        {
            entity.DateClosed = dto.DateClosed?.Date ?? entity.DateClosed ?? DateTime.UtcNow.Date;
            entity.ClosureReason = dto.ClosureReason?.Trim();
        }
        else
        {
            entity.DateClosed = null;
            entity.ClosureReason = null;
        }

        var oldNextFollowUp = entity.NextFollowUpDate;
        entity.NextFollowUpDate = dto.NextFollowUpDate?.Date;
        entity.Notes = dto.Notes?.Trim() ?? "";
        entity.UpdatedByUserId = CurrentUserId;
        entity.UpdatedByName = CurrentUserFullName;
        entity.UpdatedDate = DateTime.UtcNow;

        // Auto-sync follow-up sub-record jika NextFollowUpDate berubah
        var newDate = dto.NextFollowUpDate?.Date;
        if (newDate.HasValue && newDate != oldNextFollowUp?.Date)
        {
            // Batalkan follow-up aktif sebelumnya
            var rootCaseId = entity.ParentCaseId ?? entity.Id;
            var existingScheduled = await _context.CoePatientCases
                .Where(f => f.ParentCaseId == rootCaseId && f.AppointmentStatus == "Scheduled")
                .ToListAsync();
            foreach (var prev in existingScheduled)
            {
                prev.AppointmentStatus = "Cancelled";
                prev.UpdatedByName = CurrentUserFullName;
                prev.UpdatedDate = DateTime.UtcNow;
            }

            var (fuCode, rootId) = await GenerateFollowUpCode(entity);
            _context.CoePatientCases.Add(BuildFollowUpRecord(entity, rootId, fuCode, newDate.Value));
        }

        var newSummary = $"Status={entity.CaseStatus}, Outcome={entity.Outcome}, Appt={entity.AppointmentStatus}";
        LogAudit("UPDATE", "CoePatientCase", entity.Id.ToString(),
            $"Update kasus {entity.CaseCode} (RM: {entity.MedicalRecord}) | Sebelum: [{oldSummary}] -> Sesudah: [{newSummary}]",
            entity.HospitalSiteId);

        await _context.SaveChangesAsync();
        return Ok(new { message = "Data kasus berhasil diperbarui." });
    }

    [HttpDelete("cases/{id}")]
    public async Task<IActionResult> DeleteCase(Guid id)
    {
        if (!HasCoeAccess()) return Forbid();

        var entity = await _context.CoePatientCases.FindAsync(id);
        if (entity == null) return NotFound(new { message = "Data kasus tidak ditemukan." });

        if (!IsCorporateCoe() && entity.HospitalSiteId != CurrentHospitalSiteId)
            return StatusCode(403, new { message = "Anda hanya dapat menghapus kasus pada rumah sakit Anda." });

        _context.CoePatientCases.Remove(entity);
        LogAudit("DELETE", "CoePatientCase", entity.Id.ToString(),
            $"Menghapus kasus CoE {entity.CaseCode} (RM: {entity.MedicalRecord})",
            entity.HospitalSiteId);

        await _context.SaveChangesAsync();
        return Ok(new { message = "Data kasus berhasil dihapus." });
    }

    // ══════════════════════════════════════════════════════════════════
    // 3. COE FOLLOW-UP SUB-RECORDS (self-referencing CoePatientCases)
    // ══════════════════════════════════════════════════════════════════

    public class CreateFollowUpDto
    {
        public DateTime ScheduledDate { get; set; }
        public string Notes { get; set; } = string.Empty;
    }

    public class ConfirmFollowUpDto
    {
        /// <summary>Attended | No-show</summary>
        public string Status { get; set; } = string.Empty;
        public string Notes { get; set; } = string.Empty;
    }

    /// <summary>GET semua follow-up untuk satu kasus (sub-records dari tabel yang sama).</summary>
    [HttpGet("cases/{caseId}/followups")]
    public async Task<IActionResult> GetFollowUps(Guid caseId)
    {
        if (!HasCoeAccess()) return Forbid();

        var patientCase = await _context.CoePatientCases.FindAsync(caseId);
        if (patientCase == null) return NotFound(new { message = "Data kasus tidak ditemukan." });
        if (!IsCorporateCoe() && patientCase.HospitalSiteId != CurrentHospitalSiteId)
            return Forbid();

        var today = DateTime.UtcNow.Date;
        var followUps = await _context.CoePatientCases
            .Where(f => f.ParentCaseId == caseId)
            .OrderByDescending(f => f.DateIdentified)
            .Select(f => new {
                f.Id,
                f.ParentCaseId,
                ScheduledDate = f.DateIdentified,
                f.AppointmentStatus,
                f.Notes,
                f.CreatedByName,
                f.CreatedDate,
                f.UpdatedByName,
                IsOverdue = f.AppointmentStatus == "Scheduled" && f.DateIdentified.Date < today
            })
            .ToListAsync();

        return Ok(followUps);
    }

    /// <summary>POST — set follow-up baru (Scheduled) untuk satu kasus sebagai sub-record.</summary>
    [HttpPost("cases/{caseId}/followups")]
    public async Task<IActionResult> CreateFollowUp(Guid caseId, [FromBody] CreateFollowUpDto dto)
    {
        if (!HasCoeAccess()) return Forbid();

        var parentCase = await _context.CoePatientCases.FindAsync(caseId);
        if (parentCase == null) return NotFound(new { message = "Data kasus tidak ditemukan." });
        if (!IsCorporateCoe() && parentCase.HospitalSiteId != CurrentHospitalSiteId)
            return Forbid();
        if (parentCase.CaseStatus == "Closed")
            return BadRequest(new { message = "Tidak dapat menambah follow-up pada kasus yang sudah Closed." });

        // Batalkan semua follow-up aktif sebelumnya (AppointmentStatus = Scheduled → Cancelled)
        var existingScheduled = await _context.CoePatientCases
            .Where(f => f.ParentCaseId == caseId && f.AppointmentStatus == "Scheduled")
            .ToListAsync();
        foreach (var prev in existingScheduled)
        {
            prev.AppointmentStatus = "Cancelled";
            prev.UpdatedByName = CurrentUserFullName;
            prev.UpdatedDate = DateTime.UtcNow;
        }

        // Buat sub-record follow-up baru dengan format {rootCode}/FU{n}
        var (fuCode2, rootId2) = await GenerateFollowUpCode(parentCase);
        var followUp = BuildFollowUpRecord(parentCase, rootId2, fuCode2, dto.ScheduledDate.Date);
        followUp.Notes = dto.Notes?.Trim() ?? "";

        // Sync NextFollowUpDate pada kasus induk
        parentCase.NextFollowUpDate = dto.ScheduledDate.Date;
        parentCase.UpdatedByUserId = CurrentUserId;
        parentCase.UpdatedByName = CurrentUserFullName;
        parentCase.UpdatedDate = DateTime.UtcNow;

        _context.CoePatientCases.Add(followUp);
        LogAudit("CREATE", "CoeFollowUp", followUp.Id.ToString(),
            $"Set follow-up {dto.ScheduledDate:dd-MM-yyyy} untuk kasus {parentCase.CaseCode}",
            parentCase.HospitalSiteId);

        await _context.SaveChangesAsync();
        return Ok(new { message = "Follow-up berhasil dijadwalkan.", id = followUp.Id, scheduledDate = followUp.DateIdentified });
    }

    /// <summary>PUT — konfirmasi follow-up sub-record (Attended / No-show).</summary>
    [HttpPut("followups/{id}/confirm")]
    public async Task<IActionResult> ConfirmFollowUp(Guid id, [FromBody] ConfirmFollowUpDto dto)
    {
        if (!HasCoeAccess()) return Forbid();

        var followUp = await _context.CoePatientCases
            .Include(f => f.ParentCase)
            .FirstOrDefaultAsync(f => f.Id == id && f.ParentCaseId != null);

        if (followUp == null) return NotFound(new { message = "Data follow-up tidak ditemukan." });
        if (!IsCorporateCoe() && followUp.HospitalSiteId != CurrentHospitalSiteId)
            return Forbid();

        var validStatuses = new[] { "Attended", "No-show" };
        if (!validStatuses.Contains(dto.Status))
            return BadRequest(new { message = "Status harus 'Attended' atau 'No-show'." });

        followUp.AppointmentStatus = dto.Status;
        if (!string.IsNullOrWhiteSpace(dto.Notes))
            followUp.Notes = dto.Notes.Trim();
        followUp.UpdatedByUserId = CurrentUserId;
        followUp.UpdatedByName = CurrentUserFullName;
        followUp.UpdatedDate = DateTime.UtcNow;

        // Sync AppointmentStatus & LastContactDate pada kasus induk
        if (followUp.ParentCase != null)
        {
            followUp.ParentCase.AppointmentStatus = dto.Status;
            followUp.ParentCase.LastContactDate = DateTime.UtcNow.Date;
            followUp.ParentCase.NextFollowUpDate = null;
            followUp.ParentCase.UpdatedByUserId = CurrentUserId;
            followUp.ParentCase.UpdatedByName = CurrentUserFullName;
            followUp.ParentCase.UpdatedDate = DateTime.UtcNow;
        }

        LogAudit("UPDATE", "CoeFollowUp", followUp.Id.ToString(),
            $"Konfirmasi follow-up {followUp.DateIdentified:dd-MM-yyyy} → {dto.Status} (kasus {followUp.ParentCase?.CaseCode})",
            followUp.HospitalSiteId);

        await _context.SaveChangesAsync();
        return Ok(new { message = $"Follow-up ditandai sebagai {dto.Status}." });
    }

    // ══════════════════════════════════════════════════════════════════
    // 4. PERFORMANCE DASHBOARD (EXACT EXCEL FORMULAS)
    // ══════════════════════════════════════════════════════════════════

    [HttpGet("dashboard")]
    public async Task<IActionResult> GetDashboard(
        [FromQuery] Guid? siteId,
        [FromQuery] Guid? coeCenterId,
        [FromQuery] string? navigator,
        [FromQuery] DateTime? startDate,
        [FromQuery] DateTime? endDate)
    {
        if (!HasCoeAccess()) return Forbid();

        var query = _context.CoePatientCases
            .Include(c => c.HospitalSite)
            .Include(c => c.CoeCenter)
            .AsQueryable();  // semua kunjungan dihitung, termasuk follow-up

        if (!IsCorporateCoe())
        {
            if (!CurrentHospitalSiteId.HasValue) return Forbid();
            query = query.Where(c => c.HospitalSiteId == CurrentHospitalSiteId.Value);
        }
        else if (siteId.HasValue)
        {
            query = query.Where(c => c.HospitalSiteId == siteId.Value);
        }

        if (coeCenterId.HasValue) query = query.Where(c => c.CoeCenterId == coeCenterId.Value);
        if (!string.IsNullOrWhiteSpace(navigator)) query = query.Where(c => c.PatientNavigator.ToLower() == navigator.Trim().ToLower());
        if (startDate.HasValue) query = query.Where(c => c.DateIdentified >= startDate.Value.Date);
        if (endDate.HasValue) query = query.Where(c => c.DateIdentified <= endDate.Value.Date.AddDays(1).AddTicks(-1));

        var cases = await query.ToListAsync();
        var today = DateTime.UtcNow.Date;

        // Semua kunjungan diperlakukan sama — tidak ada pembedaan follow-up vs kasus utama
        int totalCases = cases.Count;

        // Conversion Rate: dari 5 tipe konversi, exclude Outcome == "Pending"
        var conversionCases = cases.Where(c => ConversionTypes.Contains(c.OpportunityType)).ToList();
        int conversionDecided = conversionCases.Count(c => !c.Outcome.Equals("Pending", StringComparison.OrdinalIgnoreCase));
        int conversionSuccess = conversionCases.Count(c => c.Outcome.Equals("Converted", StringComparison.OrdinalIgnoreCase));
        double conversionRate = conversionDecided > 0
            ? Math.Round((double)conversionSuccess * 100.0 / conversionDecided, 1)
            : 0.0;

        // Leakage Recoveries
        var recoveryCases = cases.Where(c => RecoveryTypes.Contains(c.OpportunityType)).ToList();
        int leakageRecoveries = recoveryCases.Count(c => c.Outcome.Equals("Recovered", StringComparison.OrdinalIgnoreCase));
        int recoveryDecided = recoveryCases.Count(c => !c.Outcome.Equals("Pending", StringComparison.OrdinalIgnoreCase));
        double recoveryRate = recoveryDecided > 0
            ? Math.Round((double)leakageRecoveries * 100.0 / recoveryDecided, 1)
            : 0.0;

        int openPendingCases = cases.Count(c =>
            c.CaseStatus.Equals("Open", StringComparison.OrdinalIgnoreCase) ||
            c.CaseStatus.Equals("Pending", StringComparison.OrdinalIgnoreCase));

        int overdueFollowUps = cases.Count(c =>
            !c.CaseStatus.Equals("Closed", StringComparison.OrdinalIgnoreCase) &&
            c.NextFollowUpDate.HasValue &&
            c.NextFollowUpDate.Value.Date < today);

        // 2. Performance by Opportunity Type (9 rows)
        var opportunityPerformance = OpportunityTypes.Select(opp =>
        {
            var matched = cases.Where(c => c.OpportunityType.Equals(opp, StringComparison.OrdinalIgnoreCase)).ToList();
            int total = matched.Count;
            int open = matched.Count(c => !c.CaseStatus.Equals("Closed", StringComparison.OrdinalIgnoreCase));
            int successful;
            int eligibleDecided;

            if (ConversionTypes.Contains(opp))
            {
                successful = matched.Count(c => c.Outcome.Equals("Converted", StringComparison.OrdinalIgnoreCase));
                eligibleDecided = matched.Count(c => !c.Outcome.Equals("Pending", StringComparison.OrdinalIgnoreCase));
            }
            else if (RecoveryTypes.Contains(opp))
            {
                successful = matched.Count(c => c.Outcome.Equals("Recovered", StringComparison.OrdinalIgnoreCase));
                eligibleDecided = matched.Count(c => !c.Outcome.Equals("Pending", StringComparison.OrdinalIgnoreCase));
            }
            else if (opp.Equals("Appointment Attendance", StringComparison.OrdinalIgnoreCase))
            {
                successful = matched.Count(c => c.AppointmentStatus.Equals("Attended", StringComparison.OrdinalIgnoreCase));
                eligibleDecided = matched.Count(c =>
                    c.AppointmentStatus.Equals("Attended", StringComparison.OrdinalIgnoreCase) ||
                    c.AppointmentStatus.Equals("No-show", StringComparison.OrdinalIgnoreCase) ||
                    c.AppointmentStatus.Equals("Cancelled", StringComparison.OrdinalIgnoreCase));
            }
            else // Pending Patient Closure
            {
                successful = matched.Count(c => c.CaseStatus.Equals("Closed", StringComparison.OrdinalIgnoreCase));
                eligibleDecided = total;
            }

            double successRate = eligibleDecided > 0
                ? Math.Round((double)successful * 100.0 / eligibleDecided, 1)
                : 0.0;

            return new
            {
                OpportunityType = opp,
                TotalCases = total,
                SuccessfulOutcomes = successful,
                EligibleDecided = eligibleDecided,
                SuccessRate = successRate,
                OpenCases = open
            };
        }).ToList();

        // 3. Case Outcome Snapshot
        var outcomeSnapshot = new
        {
            Converted = cases.Count(c => c.Outcome.Equals("Converted", StringComparison.OrdinalIgnoreCase)),
            Recovered = cases.Count(c => c.Outcome.Equals("Recovered", StringComparison.OrdinalIgnoreCase)),
            NotConverted = cases.Count(c => c.Outcome.Equals("Not Converted", StringComparison.OrdinalIgnoreCase)),
            Pending = cases.Count(c => c.Outcome.Equals("Pending", StringComparison.OrdinalIgnoreCase)),
            AppointmentsAttended = cases.Count(c => c.AppointmentStatus.Equals("Attended", StringComparison.OrdinalIgnoreCase)),
            AppointmentsNoShow = cases.Count(c => c.AppointmentStatus.Equals("No-show", StringComparison.OrdinalIgnoreCase))
        };

        // 4. Breakdown by CoE Center
        var coeBreakdown = cases
            .GroupBy(c => new { c.CoeCenterId, Name = c.CoeCenter?.Name ?? "Lainnya", Code = c.CoeCenter?.Code ?? "" })
            .Select(g =>
            {
                var conv = g.Where(x => ConversionTypes.Contains(x.OpportunityType)).ToList();
                var convDec = conv.Count(x => !x.Outcome.Equals("Pending", StringComparison.OrdinalIgnoreCase));
                var convOk = conv.Count(x => x.Outcome.Equals("Converted", StringComparison.OrdinalIgnoreCase));
                return new
                {
                    g.Key.CoeCenterId,
                    CoeName = g.Key.Name,
                    CoeCode = g.Key.Code,
                    TotalCases = g.Count(),
                    Converted = g.Count(x => x.Outcome.Equals("Converted", StringComparison.OrdinalIgnoreCase)),
                    Recovered = g.Count(x => x.Outcome.Equals("Recovered", StringComparison.OrdinalIgnoreCase)),
                    NotConverted = g.Count(x => x.Outcome.Equals("Not Converted", StringComparison.OrdinalIgnoreCase)),
                    Pending = g.Count(x => x.Outcome.Equals("Pending", StringComparison.OrdinalIgnoreCase)),
                    OpenCases = g.Count(x => !x.CaseStatus.Equals("Closed", StringComparison.OrdinalIgnoreCase)),
                    ConversionSuccess = convOk,
                    ConversionDecided = convDec,
                    ConversionRate = convDec > 0 ? Math.Round((double)convOk * 100.0 / convDec, 1) : 0.0
                };
            })
            .OrderByDescending(x => x.TotalCases)
            .ToList();

        // 5. Breakdown by Hospital Site
        var siteBreakdown = cases
            .GroupBy(c => new { c.HospitalSiteId, Name = c.HospitalSite?.Name ?? "Unknown", Code = c.HospitalSite?.Code ?? "" })
            .Select(g =>
            {
                var conv = g.Where(x => ConversionTypes.Contains(x.OpportunityType)).ToList();
                var convDec = conv.Count(x => !x.Outcome.Equals("Pending", StringComparison.OrdinalIgnoreCase));
                var convOk = conv.Count(x => x.Outcome.Equals("Converted", StringComparison.OrdinalIgnoreCase));
                return new
                {
                    SiteId = g.Key.HospitalSiteId,
                    SiteName = g.Key.Name,
                    SiteCode = g.Key.Code,
                    TotalCases = g.Count(),
                    Converted = g.Count(x => x.Outcome.Equals("Converted", StringComparison.OrdinalIgnoreCase)),
                    Recovered = g.Count(x => x.Outcome.Equals("Recovered", StringComparison.OrdinalIgnoreCase)),
                    NotConverted = g.Count(x => x.Outcome.Equals("Not Converted", StringComparison.OrdinalIgnoreCase)),
                    Pending = g.Count(x => x.Outcome.Equals("Pending", StringComparison.OrdinalIgnoreCase)),
                    OpenCases = g.Count(x => !x.CaseStatus.Equals("Closed", StringComparison.OrdinalIgnoreCase)),
                    ConversionSuccess = convOk,
                    ConversionDecided = convDec,
                    ConversionRate = convDec > 0 ? Math.Round((double)convOk * 100.0 / convDec, 1) : 0.0
                };
            })
            .OrderByDescending(x => x.TotalCases)
            .ToList();

        var navigators = cases
            .Select(c => c.PatientNavigator)
            .Where(n => !string.IsNullOrWhiteSpace(n))
            .Distinct()
            .OrderBy(n => n)
            .ToList();

        return Ok(new
        {
            Summary = new
            {
                TotalCases = totalCases,
                ConversionRate = conversionRate,
                ConversionSuccess = conversionSuccess,
                ConversionDecided = conversionDecided,
                LeakageRecoveries = leakageRecoveries,
                RecoveryRate = recoveryRate,
                OpenPendingCases = openPendingCases,
                OverdueFollowUps = overdueFollowUps
            },
            PerformanceByOpportunityType = opportunityPerformance,
            OutcomeSnapshot = outcomeSnapshot,
            CoeBreakdown = coeBreakdown,
            SiteBreakdown = siteBreakdown,
            Navigators = navigators
        });
    }
}
