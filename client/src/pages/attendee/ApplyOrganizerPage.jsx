import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  AlertCircle,
  Building2,
  Clock,
  Globe,
  ImagePlus,
  Loader2,
  RefreshCw,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { organizersApi } from "../../api/organizers.api";
import { extractApiError } from "../../api/auth.api";

const MAX_LOGO_BYTES = 5 * 1024 * 1024;

export default function ApplyOrganizerPage() {
  const { user, refreshMe } = useAuth();
  const [checkingStatus, setCheckingStatus] = useState(false);

  const [orgName, setOrgName] = useState(user?.organizerProfile?.orgName || "");
  const [bio, setBio] = useState(user?.organizerProfile?.bio || "");
  const [website, setWebsite] = useState(user?.organizerProfile?.website || "");
  const [twitter, setTwitter] = useState(user?.organizerProfile?.socials?.twitter || "");
  const [instagram, setInstagram] = useState(user?.organizerProfile?.socials?.instagram || "");
  const [linkedin, setLinkedin] = useState(user?.organizerProfile?.socials?.linkedin || "");
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState(user?.organizerProfile?.logoUrl || "");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  useEffect(() => {
    if (!user?.organizerProfile) return;
    setOrgName((prev) => prev || user.organizerProfile.orgName || "");
    setBio((prev) => prev || user.organizerProfile.bio || "");
    setWebsite((prev) => prev || user.organizerProfile.website || "");
    setTwitter((prev) => prev || user.organizerProfile.socials?.twitter || "");
    setInstagram((prev) => prev || user.organizerProfile.socials?.instagram || "");
    setLinkedin((prev) => prev || user.organizerProfile.socials?.linkedin || "");
    if (!logoFile && user.organizerProfile.logoUrl) {
      setLogoPreview(user.organizerProfile.logoUrl);
    }
  }, [user, logoFile]);

  useEffect(() => {
    return () => {
      if (logoPreview && logoPreview.startsWith("blob:")) {
        URL.revokeObjectURL(logoPreview);
      }
    };
  }, [logoPreview]);

  if (user?.role === "organizer" || user?.organizerStatus === "approved") {
    return <Navigate to="/organizer" replace />;
  }

  if (user?.role === "admin") {
    return <Navigate to="/admin" replace />;
  }

  const handleLogoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file (PNG, JPG, WEBP, or GIF).");
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      toast.error("Logo image must be 5 MB or smaller.");
      return;
    }

    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  };

  const clearSelectedLogo = () => {
    setLogoFile(null);
    setLogoPreview(user?.organizerProfile?.logoUrl || "");
  };

  const handleRefreshStatus = async () => {
    setCheckingStatus(true);
    try {
      const updated = await refreshMe();
      if (updated?.role === "organizer" || updated?.organizerStatus === "approved") {
        toast.success("Congratulations! Your organizer application was approved.");
      } else if (updated?.organizerStatus === "rejected") {
        toast.error("Your application was not approved. Please review the feedback below.");
      } else {
        toast("Your application is still under review.");
      }
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (orgName.trim().length < 2) {
      toast.error("Organization name must be at least 2 characters.");
      return;
    }
    if (bio.trim().length < 10) {
      toast.error("Please write a short bio (at least 10 characters).");
      return;
    }

    setSubmitting(true);
    try {
      await organizersApi.apply({
        orgName: orgName.trim(),
        bio: bio.trim(),
        website: website.trim(),
        socials: {
          twitter: twitter.trim(),
          instagram: instagram.trim(),
          linkedin: linkedin.trim(),
        },
        logoFile,
      });
      await refreshMe();
      toast.success("Organizer application submitted for admin review!");
    } catch (err) {
      toast.error(extractApiError(err, "Failed to submit organizer application."));
    } finally {
      setSubmitting(false);
    }
  };

  if (user?.organizerStatus === "pending") {
    const profile = user.organizerProfile || {};
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-amber-200 bg-white p-8 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-600/20">
              <Clock className="h-3.5 w-3.5" />
              Pending Admin Review
            </span>
            <button
              type="button"
              onClick={handleRefreshStatus}
              disabled={checkingStatus}
              className="btn-secondary py-1.5 text-xs"
            >
              {checkingStatus ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Check Status
            </button>
          </div>

          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            Application Submitted
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Thanks for applying to host events on EventHub! An administrator is reviewing your
            organization profile. You&apos;ll receive an email notification as soon as a decision is
            made.
          </p>

          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
            <div className="flex items-start gap-4">
              {profile.logoUrl ? (
                <img
                  src={profile.logoUrl}
                  alt={profile.orgName}
                  className="h-14 w-14 rounded-xl border border-slate-200 object-cover"
                />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-lg font-bold text-indigo-700">
                  {(profile.orgName || "O").slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-bold text-slate-900">{profile.orgName}</h2>
                {profile.slug && (
                  <p className="text-xs font-medium text-slate-500">
                    Public URL: /organizers/{profile.slug}
                  </p>
                )}
                <p className="mt-2 text-sm text-slate-600">{profile.bio}</p>
                {profile.appliedAt && (
                  <p className="mt-3 text-xs text-slate-400">
                    Submitted on {new Date(profile.appliedAt).toLocaleString()}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <Sparkles className="h-3.5 w-3.5" />
            Host on EventHub
          </span>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Apply to Become an Organizer
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Once approved by an admin, you&apos;ll unlock the Organizer Studio to create multi-tier
            events, sell tickets, and check in attendees with QR codes.
          </p>
        </div>

        {user?.organizerStatus === "rejected" && (
          <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 p-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <p className="text-sm font-semibold text-rose-900">
                  Your previous application was not approved
                </p>
                {user.organizerProfile?.rejectionReason && (
                  <p className="mt-1 text-sm text-rose-800">
                    Reviewer note: {user.organizerProfile.rejectionReason}
                  </p>
                )}
                <p className="mt-1.5 text-xs text-rose-700">
                  You can update your organization details below and reapply.
                </p>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid gap-6 sm:grid-cols-[120px_1fr]">
            <div>
              <span className="mb-2 block text-sm font-medium text-slate-700">Logo</span>
              <div className="relative flex h-28 w-28 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50">
                {logoPreview ? (
                  <>
                    <img
                      src={logoPreview}
                      alt="Logo preview"
                      className="h-full w-full object-cover"
                    />
                    {logoFile && (
                      <button
                        type="button"
                        onClick={clearSelectedLogo}
                        className="absolute right-1.5 top-1.5 rounded-full bg-slate-900/75 p-1 text-white hover:bg-slate-900"
                        aria-label="Remove selected logo"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </>
                ) : (
                  <label className="flex cursor-pointer flex-col items-center gap-1 p-2 text-center text-xs text-slate-500 hover:text-indigo-600">
                    <ImagePlus className="h-6 w-6" />
                    <span>Upload</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={handleLogoChange}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
              {logoPreview && (
                <label className="mt-2 inline-block cursor-pointer text-xs font-semibold text-indigo-600 hover:text-indigo-700">
                  Change logo
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleLogoChange}
                    className="hidden"
                  />
                </label>
              )}
              <p className="mt-1 text-[11px] text-slate-400">Optional · Max 5 MB</p>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="apply-org-name"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Organization / Brand Name <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="apply-org-name"
                    type="text"
                    required
                    maxLength={100}
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder="e.g., Horizon Tech Community"
                    className="input-field pl-10"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="apply-bio"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  About Your Organization <span className="text-rose-500">*</span>
                </label>
                <textarea
                  id="apply-bio"
                  rows={4}
                  required
                  maxLength={600}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Tell attendees what kinds of events you host and what makes your community unique..."
                  className="input-field resize-none"
                />
                <p className="mt-1 text-right text-xs text-slate-400">{bio.length}/600</p>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-5">
            <h2 className="text-sm font-semibold text-slate-900">
              Website &amp; Social Links <span className="font-normal text-slate-400">(Optional)</span>
            </h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="apply-website" className="mb-1.5 block text-xs font-medium text-slate-600">
                  Website URL
                </label>
                <div className="relative">
                  <Globe className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="apply-website"
                    type="url"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://yourorg.com"
                    className="input-field pl-10"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="apply-twitter" className="mb-1.5 block text-xs font-medium text-slate-600">
                  Twitter / X URL
                </label>
                <input
                  id="apply-twitter"
                  type="url"
                  value={twitter}
                  onChange={(e) => setTwitter(e.target.value)}
                  placeholder="https://twitter.com/yourhandle"
                  className="input-field"
                />
              </div>

              <div>
                <label htmlFor="apply-instagram" className="mb-1.5 block text-xs font-medium text-slate-600">
                  Instagram URL
                </label>
                <input
                  id="apply-instagram"
                  type="url"
                  value={instagram}
                  onChange={(e) => setInstagram(e.target.value)}
                  placeholder="https://instagram.com/yourhandle"
                  className="input-field"
                />
              </div>

              <div>
                <label htmlFor="apply-linkedin" className="mb-1.5 block text-xs font-medium text-slate-600">
                  LinkedIn URL
                </label>
                <input
                  id="apply-linkedin"
                  type="url"
                  value={linkedin}
                  onChange={(e) => setLinkedin(e.target.value)}
                  placeholder="https://linkedin.com/company/yourorg"
                  className="input-field"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
            <button type="submit" disabled={submitting} className="btn-primary px-6">
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Submitting application...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  {user?.organizerStatus === "rejected"
                    ? "Resubmit Application"
                    : "Submit Application"}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
