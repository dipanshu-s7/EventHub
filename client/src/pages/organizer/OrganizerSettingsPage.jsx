import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  BarChart3,
  Building2,
  Calendar,
  Globe,
  ImagePlus,
  Loader2,
  Save,
  Settings,
  X,
} from "lucide-react";
import DashboardLayout from "../../components/layout/DashboardLayout";
import { useAuth } from "../../context/AuthContext";
import { organizersApi } from "../../api/organizers.api";
import { extractApiError } from "../../api/auth.api";

const MAX_LOGO_BYTES = 5 * 1024 * 1024;

export default function OrganizerSettingsPage() {
  const { user, refreshMe } = useAuth();
  const profile = user?.organizerProfile || {};

  const [orgName, setOrgName] = useState(profile.orgName || "");
  const [bio, setBio] = useState(profile.bio || "");
  const [website, setWebsite] = useState(profile.website || "");
  const [twitter, setTwitter] = useState(profile.socials?.twitter || "");
  const [instagram, setInstagram] = useState(profile.socials?.instagram || "");
  const [linkedin, setLinkedin] = useState(profile.socials?.linkedin || "");
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState(profile.logoUrl || "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setOrgName(user?.organizerProfile?.orgName || "");
    setBio(user?.organizerProfile?.bio || "");
    setWebsite(user?.organizerProfile?.website || "");
    setTwitter(user?.organizerProfile?.socials?.twitter || "");
    setInstagram(user?.organizerProfile?.socials?.instagram || "");
    setLinkedin(user?.organizerProfile?.socials?.linkedin || "");
    if (!logoFile) {
      setLogoPreview(user?.organizerProfile?.logoUrl || "");
    }
  }, [user, logoFile]);

  useEffect(() => {
    return () => {
      if (logoPreview && logoPreview.startsWith("blob:")) {
        URL.revokeObjectURL(logoPreview);
      }
    };
  }, [logoPreview]);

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

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (orgName.trim().length < 2) {
      toast.error("Organization name must be at least 2 characters.");
      return;
    }
    if (bio.trim().length < 10) {
      toast.error("Bio must be at least 10 characters.");
      return;
    }

    setSaving(true);
    try {
      await organizersApi.updateProfile({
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
      setLogoFile(null);
      await refreshMe();
      toast.success("Organizer profile saved!");
    } catch (err) {
      toast.error(extractApiError(err, "Failed to update organizer profile."));
    } finally {
      setSaving(false);
    }
  };

  const organizerNavItems = [
    { to: "/organizer", label: "Overview", icon: BarChart3, end: true },
    { to: "/organizer/events", label: "My Events", icon: Calendar },
    { to: "/organizer/settings", label: "Profile Settings", icon: Settings },
  ];

  return (
    <DashboardLayout
      badge="Organizer Studio"
      title={profile.orgName || "Your Organization"}
      subtitle={profile.slug ? `/organizers/${profile.slug}` : "Manage your host identity"}
      navItems={organizerNavItems}
      footerLink={
        profile.slug
          ? { to: `/organizers/${profile.slug}`, label: "View Public Profile" }
          : null
      }
    >
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Organizer Profile Settings
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Customize how your brand appears on your public organizer page and event listings.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid gap-6 sm:grid-cols-[120px_1fr]">
            <div>
              <span className="mb-2 block text-sm font-medium text-slate-700">Org Logo</span>
              <div className="relative flex h-28 w-28 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50">
                {logoPreview ? (
                  <>
                    <img
                      src={logoPreview}
                      alt="Organization logo"
                      className="h-full w-full object-cover"
                    />
                    {logoFile && (
                      <button
                        type="button"
                        onClick={() => {
                          setLogoFile(null);
                          setLogoPreview(profile.logoUrl || "");
                        }}
                        className="absolute right-1.5 top-1.5 rounded-full bg-slate-900/75 p-1 text-white hover:bg-slate-900"
                        aria-label="Revert logo selection"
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
              <label className="mt-2 inline-block cursor-pointer text-xs font-semibold text-indigo-600 hover:text-indigo-700">
                {logoPreview ? "Replace logo" : "Choose image"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleLogoChange}
                  className="hidden"
                />
              </label>
              <p className="mt-1 text-[11px] text-slate-400">PNG/JPG/WEBP · Max 5 MB</p>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="settings-org-name"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Organization Name
                </label>
                <div className="relative">
                  <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="settings-org-name"
                    type="text"
                    required
                    maxLength={100}
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    className="input-field pl-10"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="settings-bio"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Public Bio
                </label>
                <textarea
                  id="settings-bio"
                  rows={4}
                  required
                  maxLength={600}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="input-field resize-none"
                />
                <p className="mt-1 text-right text-xs text-slate-400">{bio.length}/600</p>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-5">
            <h2 className="text-sm font-semibold text-slate-900">Website &amp; Social Links</h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="settings-website"
                  className="mb-1.5 block text-xs font-medium text-slate-600"
                >
                  Website URL
                </label>
                <div className="relative">
                  <Globe className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="settings-website"
                    type="url"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://yourorg.com"
                    className="input-field pl-10"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="settings-twitter"
                  className="mb-1.5 block text-xs font-medium text-slate-600"
                >
                  Twitter / X URL
                </label>
                <input
                  id="settings-twitter"
                  type="url"
                  value={twitter}
                  onChange={(e) => setTwitter(e.target.value)}
                  placeholder="https://twitter.com/yourhandle"
                  className="input-field"
                />
              </div>

              <div>
                <label
                  htmlFor="settings-instagram"
                  className="mb-1.5 block text-xs font-medium text-slate-600"
                >
                  Instagram URL
                </label>
                <input
                  id="settings-instagram"
                  type="url"
                  value={instagram}
                  onChange={(e) => setInstagram(e.target.value)}
                  placeholder="https://instagram.com/yourhandle"
                  className="input-field"
                />
              </div>

              <div>
                <label
                  htmlFor="settings-linkedin"
                  className="mb-1.5 block text-xs font-medium text-slate-600"
                >
                  LinkedIn URL
                </label>
                <input
                  id="settings-linkedin"
                  type="url"
                  value={linkedin}
                  onChange={(e) => setLinkedin(e.target.value)}
                  placeholder="https://linkedin.com/company/yourorg"
                  className="input-field"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end border-t border-slate-100 pt-5">
            <button type="submit" disabled={saving} className="btn-primary px-6">
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving changes...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Save Changes
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
