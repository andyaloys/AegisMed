using System;

namespace AegisMed.Core.Entities;

/// <summary>
/// Patient Navigator Case Tracker episode for Centre of Excellence (CoE).
/// One row represents one patient navigation opportunity episode.
/// </summary>
public class CoePatientCase
{
    public Guid Id { get; set; }
    public string CaseCode { get; set; } = string.Empty; // Auto-generated e.g., PN-MHJS-202612-001

    public Guid HospitalSiteId { get; set; }
    public HospitalSite? HospitalSite { get; set; }

    public DateTime DateIdentified { get; set; } = DateTime.UtcNow.Date;
    public string PatientName { get; set; } = string.Empty;
    public string MedicalRecord { get; set; } = string.Empty;
    public DateTime? DateOfBirth { get; set; }
    public string Diagnosis { get; set; } = string.Empty;
    public string DoctorName { get; set; } = string.Empty;

    public Guid CoeCenterId { get; set; }
    public CoeCenter? CoeCenter { get; set; }

    public string PatientNavigator { get; set; } = string.Empty;

    // Referral Source: Internal / External / Self-referral / Other
    public string ReferralSource { get; set; } = "Internal";
    public Guid? ReferralSiteId { get; set; }          // RS Mayapada jika Internal
    public HospitalSite? ReferralSite { get; set; }
    public string? ReferralExternalName { get; set; }  // Nama RS luar jika External

    // 9 Opportunity Types from Patient Navigator reference
    public string OpportunityType { get; set; } = "Surgery Conversion";
    public string ServiceDepartment { get; set; } = string.Empty;

    public DateTime? LastContactDate { get; set; }

    // Reference: Pending, Scheduled, Attended, No-show, Cancelled
    public string AppointmentStatus { get; set; } = "Pending";

    // 4 Core Outcomes: Pending, Converted, Recovered, Not Converted
    public string Outcome { get; set; } = "Pending";

    // Open, Pending, Closed
    public string CaseStatus { get; set; } = "Open";

    // Reference: Service completed, Patient declined, Unable to contact, Referred elsewhere, Duplicate / entered in error, Other
    public string? ClosureReason { get; set; }

    public DateTime? NextFollowUpDate { get; set; }
    public DateTime? DateClosed { get; set; }
    public string Notes { get; set; } = string.Empty;

    // Self-referencing: null = kasus utama, ada nilai = follow-up sub-record
    public Guid? ParentCaseId { get; set; }
    public CoePatientCase? ParentCase { get; set; }
    public ICollection<CoePatientCase> FollowUps { get; set; } = new List<CoePatientCase>();

    // Audit trail fields
    public Guid? CreatedByUserId { get; set; }
    public string CreatedByName { get; set; } = string.Empty;
    public DateTime CreatedDate { get; set; } = DateTime.UtcNow;

    public Guid? UpdatedByUserId { get; set; }
    public string UpdatedByName { get; set; } = string.Empty;
    public DateTime? UpdatedDate { get; set; }
}
