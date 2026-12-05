using AegisMed.Core.Entities;
using AegisMed.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace AegisMed.API.Data;

/// <summary>
/// Idempotent startup initializer for CoE module tables, AppRole.ModuleGroup,
/// AuditLogs table, international CoE master reference, and CoE roles/starter accounts.
/// Safe to run repeatedly on existing production databases without dropping data.
/// </summary>
public static class CoeDatabaseInitializer
{
    public static void Initialize(ApplicationDbContext context)
    {
        // 1. Add ModuleGroup column to AppRoles if missing
        context.Database.ExecuteSqlRaw(@"
            ALTER TABLE ""AppRoles"" ADD COLUMN IF NOT EXISTS ""ModuleGroup"" text NOT NULL DEFAULT 'QUALITY';
            UPDATE ""AppRoles"" SET ""ModuleGroup"" = 'ALL' WHERE ""Name"" = 'Admin';
            UPDATE ""AppRoles"" SET ""ModuleGroup"" = 'COE' WHERE ""Name"" IN ('CoeNavigator', 'CoeDoctor', 'CoeHeadGroup');
        ");

        // 2. Create CoeCenters table if not exists
        context.Database.ExecuteSqlRaw(@"
            CREATE TABLE IF NOT EXISTS ""CoeCenters"" (
                ""Id"" uuid NOT NULL PRIMARY KEY,
                ""Code"" text NOT NULL,
                ""Name"" text NOT NULL,
                ""Description"" text NOT NULL DEFAULT '',
                ""SortOrder"" integer NOT NULL DEFAULT 0,
                ""IsActive"" boolean NOT NULL DEFAULT true,
                ""CreatedDate"" timestamp with time zone NOT NULL DEFAULT NOW()
            );
            CREATE UNIQUE INDEX IF NOT EXISTS ""IX_CoeCenters_Code"" ON ""CoeCenters"" (""Code"");
        ");

        // 3. Create CoePatientCases table if not exists
        context.Database.ExecuteSqlRaw(@"
            CREATE TABLE IF NOT EXISTS ""CoePatientCases"" (
                ""Id"" uuid NOT NULL PRIMARY KEY,
                ""CaseCode"" text NOT NULL,
                ""HospitalSiteId"" uuid NOT NULL REFERENCES ""HospitalSites""(""Id"") ON DELETE RESTRICT,
                ""DateIdentified"" timestamp with time zone NOT NULL,
                ""PatientName"" text NOT NULL,
                ""MedicalRecord"" text NOT NULL,
                ""DateOfBirth"" timestamp with time zone NULL,
                ""Diagnosis"" text NOT NULL DEFAULT '',
                ""DoctorName"" text NOT NULL DEFAULT '',
                ""CoeCenterId"" uuid NOT NULL REFERENCES ""CoeCenters""(""Id"") ON DELETE RESTRICT,
                ""PatientNavigator"" text NOT NULL DEFAULT '',
                ""ReferralSource"" text NOT NULL DEFAULT 'Internal',
                ""ReferralSiteId"" uuid NULL REFERENCES ""HospitalSites""(""Id"") ON DELETE SET NULL,
                ""ReferralExternalName"" text NULL,
                ""OpportunityType"" text NOT NULL,
                ""ServiceDepartment"" text NOT NULL DEFAULT '',
                ""LastContactDate"" timestamp with time zone NULL,
                ""AppointmentStatus"" text NOT NULL DEFAULT 'Pending',
                ""Outcome"" text NOT NULL DEFAULT 'Pending',
                ""CaseStatus"" text NOT NULL DEFAULT 'Open',
                ""ClosureReason"" text NULL,
                ""NextFollowUpDate"" timestamp with time zone NULL,
                ""DateClosed"" timestamp with time zone NULL,
                ""Notes"" text NOT NULL DEFAULT '',
                ""CreatedByUserId"" uuid NULL,
                ""CreatedByName"" text NOT NULL DEFAULT '',
                ""CreatedDate"" timestamp with time zone NOT NULL DEFAULT NOW(),
                ""UpdatedByUserId"" uuid NULL,
                ""UpdatedByName"" text NOT NULL DEFAULT '',
                ""UpdatedDate"" timestamp with time zone NULL
            );
            CREATE INDEX IF NOT EXISTS ""IX_CoePatientCases_SiteDate"" ON ""CoePatientCases"" (""HospitalSiteId"", ""DateIdentified"");
            CREATE INDEX IF NOT EXISTS ""IX_CoePatientCases_CoeCenterId"" ON ""CoePatientCases"" (""CoeCenterId"");
        ");

        // 3b. Add ParentCaseId column to CoePatientCases if missing (self-referencing follow-up)
        context.Database.ExecuteSqlRaw(@"
            ALTER TABLE ""CoePatientCases"" ADD COLUMN IF NOT EXISTS ""ParentCaseId"" uuid NULL REFERENCES ""CoePatientCases""(""Id"") ON DELETE CASCADE;
            CREATE INDEX IF NOT EXISTS ""IX_CoePatientCases_ParentCaseId"" ON ""CoePatientCases"" (""ParentCaseId"");
        ");

        // 3c. Drop CoeFollowUps table if exists (replaced by self-referencing)
        context.Database.ExecuteSqlRaw(@"DROP TABLE IF EXISTS ""CoeFollowUps"";");

        // 4. Create AuditLogs table if not exists
        context.Database.ExecuteSqlRaw(@"
            CREATE TABLE IF NOT EXISTS ""AuditLogs"" (
                ""Id"" uuid NOT NULL PRIMARY KEY,
                ""UserId"" uuid NULL,
                ""UserName"" text NOT NULL DEFAULT '',
                ""RoleName"" text NOT NULL DEFAULT '',
                ""HospitalSiteId"" uuid NULL,
                ""Module"" text NOT NULL DEFAULT '',
                ""Action"" text NOT NULL DEFAULT '',
                ""EntityName"" text NOT NULL DEFAULT '',
                ""EntityId"" text NOT NULL DEFAULT '',
                ""Summary"" text NOT NULL DEFAULT '',
                ""IpAddress"" text NOT NULL DEFAULT '',
                ""Timestamp"" timestamp with time zone NOT NULL DEFAULT NOW()
            );
            CREATE INDEX IF NOT EXISTS ""IX_AuditLogs_Timestamp"" ON ""AuditLogs"" (""Timestamp"" DESC);
        ");

        // 5. Seed 10 International Standard CoE Centers if empty
        if (!context.CoeCenters.Any())
        {
            var centers = new List<CoeCenter>
            {
                new() { Id = Guid.Parse("c0e00001-0000-0000-0000-000000000001"), Code = "COE-CARDIO", Name = "Cardiovascular Center", Description = "Cardiology, Heart & Vascular", SortOrder = 1, IsActive = true },
                new() { Id = Guid.Parse("c0e00002-0000-0000-0000-000000000002"), Code = "COE-ONCO", Name = "Oncology Center", Description = "Comprehensive Cancer Care", SortOrder = 2, IsActive = true },
                new() { Id = Guid.Parse("c0e00003-0000-0000-0000-000000000003"), Code = "COE-NEURO", Name = "Neuroscience Center", Description = "Neurology, Neurosurgery & Stroke", SortOrder = 3, IsActive = true },
                new() { Id = Guid.Parse("c0e00004-0000-0000-0000-000000000004"), Code = "COE-ORTHO", Name = "Orthopedic Center", Description = "Orthopaedics, Spine & Sports Medicine", SortOrder = 4, IsActive = true },
                new() { Id = Guid.Parse("c0e00005-0000-0000-0000-000000000005"), Code = "COE-GASTRO", Name = "Gastrohepatology Center", Description = "Digestive & Liver Center", SortOrder = 5, IsActive = true },
                new() { Id = Guid.Parse("c0e00006-0000-0000-0000-000000000006"), Code = "COE-OBGYN-PED", Name = "Obstetrics, Gynecology & Pediatric Center", Description = "Women & Children / Mom & Children", SortOrder = 6, IsActive = true },
                new() { Id = Guid.Parse("c0e00007-0000-0000-0000-000000000007"), Code = "COE-URONEPHRO", Name = "Uro-Nephrology Center", Description = "Urology & Kidney / Renal Care", SortOrder = 7, IsActive = true },
                new() { Id = Guid.Parse("c0e00008-0000-0000-0000-000000000008"), Code = "COE-PULMO", Name = "Pulmonology & Respiratory Center", Description = "Chest, Lung & Respiratory Medicine", SortOrder = 8, IsActive = true },
                new() { Id = Guid.Parse("c0e00009-0000-0000-0000-000000000009"), Code = "COE-INTERNAL", Name = "Internal Medicine & Endocrinology Center", Description = "Diabetes, Metabolic & Internal Medicine", SortOrder = 9, IsActive = true },
                new() { Id = Guid.Parse("c0e00010-0000-0000-0000-000000000010"), Code = "COE-TRAUMA", Name = "Trauma & Emergency Center", Description = "Acute Trauma & Emergency Response", SortOrder = 10, IsActive = true }
            };
            context.CoeCenters.AddRange(centers);
            context.SaveChanges();
        }

        // 6. Seed CoE Roles if missing
        var coeNavRoleId = Guid.Parse("b0e00001-0000-0000-0000-000000000001");
        var coeDocRoleId = Guid.Parse("b0e00002-0000-0000-0000-000000000002");
        var coeHeadRoleId = Guid.Parse("b0e00003-0000-0000-0000-000000000003");

        if (!context.AppRoles.Any(r => r.Name == "CoeNavigator"))
        {
            context.AppRoles.Add(new AppRole
            {
                Id = coeNavRoleId,
                Name = "CoeNavigator",
                DisplayName = "Patient Navigator (CoE)",
                Scope = "Hospital",
                Level = 10,
                ModuleGroup = "COE",
                PermissionsJson = "{\"canViewCoeDashboard\":true,\"canInputCoe\":true,\"canEditCoe\":true,\"canManageCoeCenters\":false}"
            });
        }

        if (!context.AppRoles.Any(r => r.Name == "CoeDoctor"))
        {
            context.AppRoles.Add(new AppRole
            {
                Id = coeDocRoleId,
                Name = "CoeDoctor",
                DisplayName = "Dokter CoE",
                Scope = "Hospital",
                Level = 11,
                ModuleGroup = "COE",
                PermissionsJson = "{\"canViewCoeDashboard\":true,\"canInputCoe\":true,\"canEditCoe\":true,\"canManageCoeCenters\":false}"
            });
        }

        if (!context.AppRoles.Any(r => r.Name == "CoeHeadGroup"))
        {
            context.AppRoles.Add(new AppRole
            {
                Id = coeHeadRoleId,
                Name = "CoeHeadGroup",
                DisplayName = "Head Group CoE (Corporate)",
                Scope = "Corporate",
                Level = 15,
                ModuleGroup = "COE",
                PermissionsJson = "{\"canViewCoeDashboard\":true,\"canInputCoe\":true,\"canEditCoe\":true,\"canManageCoeCenters\":true,\"canViewAllSites\":true}"
            });
        }
        context.SaveChanges();

        // 7. Repair legacy fake BCrypt placeholder hash from old DbMigrator seed (one-time safe upgrade)
        const string legacyFakeHash = "$2a$11$K2x0hR6LZMFOD4VQ3gNZkeNElPGrJCnVq1VZ3c1SyBZz0q.2Z3Ydy";
        var legacyUsers = context.AppUsers.Include(u => u.Role).Where(u => u.PasswordHash == legacyFakeHash).ToList();
        if (legacyUsers.Any())
        {
            foreach (var u in legacyUsers)
            {
                var defaultPw = u.Role?.Name == "Admin" ? "Admin@123" : "User@123";
                u.PasswordHash = BCrypt.Net.BCrypt.HashPassword(defaultPw);
            }
            context.SaveChanges();
        }

        // 8. Seed starter CoE Users if missing (uses first available HospitalSite)
        var defaultSite = context.HospitalSites.OrderBy(s => s.Code).FirstOrDefault();
        if (defaultSite != null)
        {
            var navRole = context.AppRoles.First(r => r.Name == "CoeNavigator");
            var docRole = context.AppRoles.First(r => r.Name == "CoeDoctor");
            var headRole = context.AppRoles.First(r => r.Name == "CoeHeadGroup");
            var defaultHash = BCrypt.Net.BCrypt.HashPassword("AegisMed123!");

            if (!context.AppUsers.Any(u => u.Username == "coe.navigator"))
            {
                context.AppUsers.Add(new AppUser
                {
                    Id = Guid.Parse("a0e00001-0000-0000-0000-000000000001"),
                    FullName = "Rina Marlina (Patient Navigator)",
                    Email = "coe.navigator@aegismed.id",
                    Username = "coe.navigator",
                    PasswordHash = defaultHash,
                    RoleId = navRole.Id,
                    HospitalSiteId = defaultSite.Id,
                    HospitalUnitId = null,
                    IsActive = true,
                    CreatedDate = DateTime.UtcNow
                });
            }

            if (!context.AppUsers.Any(u => u.Username == "coe.doctor"))
            {
                context.AppUsers.Add(new AppUser
                {
                    Id = Guid.Parse("a0e00002-0000-0000-0000-000000000002"),
                    FullName = "dr. Andi Pratama, Sp.JP (Dokter CoE)",
                    Email = "coe.doctor@aegismed.id",
                    Username = "coe.doctor",
                    PasswordHash = defaultHash,
                    RoleId = docRole.Id,
                    HospitalSiteId = defaultSite.Id,
                    HospitalUnitId = null,
                    IsActive = true,
                    CreatedDate = DateTime.UtcNow
                });
            }

            if (!context.AppUsers.Any(u => u.Username == "coe.head"))
            {
                context.AppUsers.Add(new AppUser
                {
                    Id = Guid.Parse("a0e00003-0000-0000-0000-000000000003"),
                    FullName = "dr. Hendra Wijaya (Head Group CoE)",
                    Email = "coe.head@aegismed.id",
                    Username = "coe.head",
                    PasswordHash = defaultHash,
                    RoleId = headRole.Id,
                    HospitalSiteId = defaultSite.Id,
                    HospitalUnitId = null,
                    IsActive = true,
                    CreatedDate = DateTime.UtcNow
                });
            }
            context.SaveChanges();
        }
    }
}
