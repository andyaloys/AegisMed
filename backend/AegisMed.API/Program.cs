using AegisMed.Core.Interfaces;
using AegisMed.Infrastructure.Data;
using AegisMed.Infrastructure.Services;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using System.Threading.RateLimiting;

AppContext.SetSwitch("Npgsql.EnableLegacyTimestampBehavior", true);

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddControllers();

// Configure CORS — only allow known frontend origins
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
    {
        policy.WithOrigins(
                "https://aegismed-mypd.my.id",
                "http://localhost:4200",
                "http://localhost:4201"
              )
              .AllowAnyMethod()
              .AllowAnyHeader();
    });
});

// Configure PostgreSQL Connection
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection") 
    ?? "Host=localhost;Database=aegismed_qms_pg;Username=postgres;Password=postgres;";

builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseNpgsql(
        connectionString,
        b => b.MigrationsAssembly("AegisMed.API")
    ));

// Register Services
builder.Services.AddScoped<IDashboardService, DashboardService>();

// Configure JWT Authentication — key WAJIB dari config/env, tidak ada fallback
var jwtKey = builder.Configuration["Jwt:Key"]
    ?? throw new InvalidOperationException("JWT Key tidak dikonfigurasi. Set Jwt__Key via environment variable.");
var jwtIssuer = builder.Configuration["Jwt:Issuer"] ?? "AegisMedAPI";
var jwtAudience = builder.Configuration["Jwt:Audience"] ?? "AegisMedClients";

builder.Services.AddAuthentication(Microsoft.AspNetCore.Authentication.JwtBearer.JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new Microsoft.IdentityModel.Tokens.TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwtIssuer,
            ValidAudience = jwtAudience,
            IssuerSigningKey = new Microsoft.IdentityModel.Tokens.SymmetricSecurityKey(System.Text.Encoding.UTF8.GetBytes(jwtKey))
        };
    });

builder.Services.AddAuthorization();

// Rate limiting — login endpoint: max 5 attempts per IP per minute
builder.Services.AddRateLimiter(options =>
{
    options.AddSlidingWindowLimiter("LoginPolicy", opt =>
    {
        opt.PermitLimit = 5;
        opt.Window = TimeSpan.FromMinutes(1);
        opt.SegmentsPerWindow = 6;
        opt.QueueProcessingOrder = QueueProcessingOrder.OldestFirst;
        opt.QueueLimit = 0;
    });
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
});

var app = builder.Build();

// Auto-migrate / auto-create database on startup
using (var scope = app.Services.CreateScope())
{
    var services = scope.ServiceProvider;
    try
    {
        var context = services.GetRequiredService<ApplicationDbContext>();
        context.Database.EnsureCreated();
        context.Database.ExecuteSqlRaw(@"
            ALTER TABLE ""EdCaseSubmissions"" ADD COLUMN IF NOT EXISTS ""Status"" integer NOT NULL DEFAULT 1;
            ALTER TABLE ""EdCaseSubmissions"" ADD COLUMN IF NOT EXISTS ""SubmittedById"" uuid NULL;
            ALTER TABLE ""EdCaseSubmissions"" ADD COLUMN IF NOT EXISTS ""SubmittedDate"" timestamp with time zone NULL;
            ALTER TABLE ""EdCaseSubmissions"" ADD COLUMN IF NOT EXISTS ""ApprovedById"" uuid NULL;
            ALTER TABLE ""EdCaseSubmissions"" ADD COLUMN IF NOT EXISTS ""ApprovedDate"" timestamp with time zone NULL;
            ALTER TABLE ""EdCaseSubmissions"" ADD COLUMN IF NOT EXISTS ""RejectionNotes"" text NULL;
        ");
        AegisMed.API.Data.CoeDatabaseInitializer.Initialize(context);
    }
    catch (Exception ex)
    {
        var logger = services.GetRequiredService<ILogger<Program>>();
        logger.LogError(ex, "An error occurred creating the DB.");
    }
}

// Configure the HTTP request pipeline.
app.UseCors("AllowFrontend");

// HTTPS redirect aktif di semua environment
app.UseHttpsRedirection();

app.UseRateLimiter();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();
