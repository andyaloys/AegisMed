using System;
using System.Collections.Generic;

namespace AegisMed.Core.Entities;

/// <summary>
/// Master referensi Centre of Excellence (CoE) berstandar internasional.
/// </summary>
public class CoeCenter
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;         // e.g., "COE-CARDIO"
    public string Name { get; set; } = string.Empty;         // e.g., "Cardiovascular Center"
    public string Description { get; set; } = string.Empty;  // e.g., "Cardiology / Heart & Vascular"
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedDate { get; set; } = DateTime.UtcNow;

    public ICollection<CoePatientCase> PatientCases { get; set; } = new List<CoePatientCase>();
}
