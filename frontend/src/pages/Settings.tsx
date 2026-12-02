import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  User as UserIcon,
  Award,
  Clock,
  Plus,
  Trash2,
  CheckCircle,
  Briefcase,
  Shield,
  Sparkles,
  Star,
  Settings as SettingsIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { teamService } from '../services/team';
import { UserSkill } from '../types';
import Badge from '../components/common/Badge';
import Modal from '../components/common/Modal';

export const Settings: React.FC = () => {
  const { user } = useAuth();
  const { activeWorkspace } = useWorkspace();
  const queryClient = useQueryClient();

  const [isAddSkillModalOpen, setIsAddSkillModalOpen] = useState(false);
  const [skillName, setSkillName] = useState('');
  const [proficiency, setProficiency] = useState<number>(4);
  const [yearsExp, setYearsExp] = useState<number>(2);
  const [availabilityHours, setAvailabilityHours] = useState<number>(25);
  const [currentWorkload, setCurrentWorkload] = useState<number>(30);
  const [preferredRoles, setPreferredRoles] = useState('Full Stack Engineer');

  // Edit Profile State
  const [isEditProfileModalOpen, setIsEditProfileModalOpen] = useState(false);
  const [headline, setHeadline] = useState(user?.headline || '');
  const [githubProfile, setGithubProfile] = useState(user?.github_profile || '');
  const [linkedinProfile, setLinkedinProfile] = useState(user?.linkedin_profile || '');
  const [education, setEducation] = useState(user?.education || '');
  const [previousProjects, setPreviousProjects] = useState(user?.previous_projects || '');
  const [collaborationPreferences, setCollaborationPreferences] = useState(user?.collaboration_preferences || 'Remote, Agile sprints');
  const [bio, setBio] = useState(user?.bio || '');
  const [department, setDepartment] = useState(user?.department || 'Engineering');

  // Update profile mutation
  const updateProfileMutation = useMutation({
    mutationFn: (data: any) => teamService.updateMyProfile(data),
    onSuccess: () => {
      setIsEditProfileModalOpen(false);
      window.location.reload();
    },
  });

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfileMutation.mutate({
      headline: headline.trim() || undefined,
      github_profile: githubProfile.trim() || undefined,
      linkedin_profile: linkedinProfile.trim() || undefined,
      education: education.trim() || undefined,
      previous_projects: previousProjects.trim() || undefined,
      collaboration_preferences: collaborationPreferences.trim() || undefined,
      bio: bio.trim() || undefined,
      department: department.trim() || undefined,
    });
  };

  // Fetch current user skills
  const { data: skills = [], isLoading: isLoadingSkills } = useQuery<UserSkill[]>({
    queryKey: ['my-skills', user?.id],
    queryFn: () => (user ? teamService.getUserSkills(user.id) : Promise.resolve([])),
    enabled: !!user,
  });

  // Add skill mutation
  const addSkillMutation = useMutation({
    mutationFn: (data: any) => teamService.addMySkill(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-skills', user?.id] });
      setIsAddSkillModalOpen(false);
      resetSkillForm();
    },
  });

  // Delete skill mutation
  const deleteSkillMutation = useMutation({
    mutationFn: (skillId: number) => teamService.deleteMySkill(skillId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-skills', user?.id] });
    },
  });

  const resetSkillForm = () => {
    setSkillName('');
    setProficiency(4);
    setYearsExp(2);
    setAvailabilityHours(25);
    setCurrentWorkload(30);
    setPreferredRoles('Full Stack Engineer');
  };

  const handleSkillSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!skillName.trim()) return;

    addSkillMutation.mutate({
      skill_name: skillName.trim(),
      proficiency: Number(proficiency),
      years_experience: Number(yearsExp),
      availability_hours_per_week: Number(availabilityHours),
      current_workload: Number(currentWorkload),
      preferred_roles: preferredRoles.trim() || undefined,
    });
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-in fade-in duration-300">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-zinc-200/80 shadow-sm">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-2 h-2 rounded-full bg-[#0070F3]" />
            <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
              Profile Configuration
            </span>
          </div>
          <h1 className="text-2xl font-bold text-zinc-900 tracking-tight">Operative Profile & Settings</h1>
          <p className="text-sm text-zinc-500 mt-1">
            Manage your personal profile, skill proficiencies, and weekly capacity for Smart Team Formation matching.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant={user?.role === 'ADMIN' ? 'error' : user?.role === 'PROJECT_MANAGER' ? 'indigo' : 'success'}>
            {user?.role}
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Profile Card */}
        <div className="md:col-span-1 bg-white p-6 rounded-xl border border-zinc-200/80 shadow-sm space-y-4 text-center">
          <div className="relative inline-block mx-auto">
            <img
              src={user?.avatar_url || 'https://api.dicebear.com/7.x/initials/svg?seed=User'}
              alt={user?.full_name}
              className="w-20 h-20 rounded-full border-2 border-zinc-200 object-cover mx-auto"
            />
            <span className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white" />
          </div>

          <div>
            <h2 className="text-base font-semibold text-zinc-900">{user?.full_name || user?.username}</h2>
            <p className="text-xs text-[#0070F3] font-medium mt-0.5">{user?.email}</p>
            {user?.headline && (
              <p className="text-[11px] text-zinc-500 font-medium mt-1">{user.headline}</p>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsEditProfileModalOpen(true)}
            className="w-full py-1.5 px-3 text-xs font-medium text-zinc-700 bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 rounded-lg transition-colors shadow-sm"
          >
            Edit Professional Profile
          </button>

          <div className="pt-4 border-t border-zinc-200/80 text-left space-y-2.5 text-xs">
            <div className="flex justify-between py-1">
              <span className="text-zinc-500 font-medium">Department:</span>
              <span className="font-semibold text-zinc-900">{user?.department || 'Engineering'}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-zinc-500 font-medium">Active Workspace:</span>
              <span className="font-semibold text-zinc-900">{activeWorkspace?.name || 'Main Workspace'}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-zinc-500 font-medium">Joined Date:</span>
              <span className="font-semibold text-zinc-900">
                {user?.created_at ? new Date(user.created_at).toLocaleDateString() : 'Active Member'}
              </span>
            </div>
          </div>

          {user?.bio && (
            <div className="pt-3 border-t border-zinc-200/80 text-left">
              <span className="text-xs font-semibold text-zinc-500 block mb-1 uppercase">Bio:</span>
              <p className="text-xs text-zinc-600 leading-relaxed">{user.bio}</p>
            </div>
          )}
        </div>

        {/* Skills & Capacity Section (Innovation 3 Engine Integration) */}
        <div className="md:col-span-2 bg-white p-6 rounded-xl border border-zinc-200/80 shadow-sm space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-200/80">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-zinc-900 uppercase tracking-wide">
                  Skills & Capacity Telemetry
                </h3>
                <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-cyan-50 text-cyan-700 border border-cyan-200 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> INNOVATION 3
                </span>
              </div>
              <p className="text-xs text-zinc-500 mt-1">
                These proficiencies feed directly into TeamFlow's Smart Team Formation recommendation algorithm.
              </p>
            </div>

            <button
              onClick={() => setIsAddSkillModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#0070F3] hover:bg-[#0060DF] text-white text-xs font-medium rounded-lg transition-colors shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Skill</span>
            </button>
          </div>

          {isLoadingSkills ? (
            <p className="text-xs text-zinc-400">Loading registered skills...</p>
          ) : skills.length === 0 ? (
            <div className="text-center py-8 bg-zinc-50 rounded-xl border border-zinc-200/70">
              <Award className="w-10 h-10 text-zinc-400 mx-auto mb-2" />
              <p className="text-xs text-zinc-700 font-semibold mb-1">No skills configured yet</p>
              <p className="text-[12px] text-zinc-500 max-w-xs mx-auto mb-3">
                Register your technical competencies so project managers can discover and invite you to matching projects.
              </p>
              <button
                onClick={() => setIsAddSkillModalOpen(true)}
                className="px-3.5 py-1.5 text-xs font-medium bg-[#0070F3] hover:bg-[#0060DF] text-white rounded-lg shadow-sm transition-colors"
              >
                Add Your First Skill
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {skills.map((s) => (
                <div
                  key={s.id}
                  className="p-4 bg-zinc-50/80 rounded-xl border border-zinc-200/80 flex items-center justify-between gap-4 hover:border-zinc-300 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-zinc-900">{s.skill_name}</span>
                      <div className="flex items-center text-amber-400">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`w-3.5 h-3.5 ${
                              i < s.proficiency ? 'fill-amber-400 text-amber-400' : 'text-zinc-200'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-zinc-500">
                      <span>{s.years_experience || 1} yrs exp</span>
                      <span>•</span>
                      <span>{s.availability_hours_per_week || 20} hrs/wk available</span>
                      <span>•</span>
                      <span>{s.current_workload || 0}% workload</span>
                      {s.preferred_roles && (
                        <>
                          <span>•</span>
                          <span className="text-[#0070F3] font-medium">{s.preferred_roles}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => deleteSkillMutation.mutate(s.id)}
                    className="p-1.5 text-zinc-400 hover:text-rose-600 rounded-lg transition-colors"
                    title="Remove Skill"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add Skill Modal */}
      <Modal isOpen={isAddSkillModalOpen} onClose={() => setIsAddSkillModalOpen(false)} title="Add / Update Skill">
        <form onSubmit={handleSkillSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">SKILL NAME *</label>
            <input
              type="text"
              required
              placeholder="e.g., React, FastAPI, PostgreSQL, UI/UX"
              value={skillName}
              onChange={(e) => setSkillName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-zinc-200 rounded-lg text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#0070F3]/20 focus:border-[#0070F3]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                PROFICIENCY LEVEL ({proficiency}/5)
              </label>
              <input
                type="range"
                min="1"
                max="5"
                value={proficiency}
                onChange={(e) => setProficiency(Number(e.target.value))}
                className="w-full accent-[#0070F3] cursor-pointer mt-1"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">YEARS EXPERIENCE</label>
              <input
                type="number"
                min="0"
                max="25"
                value={yearsExp}
                onChange={(e) => setYearsExp(Number(e.target.value))}
                className="w-full px-3 py-1.5 text-sm bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-[#0070F3]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">AVAILABLE HOURS / WEEK</label>
              <input
                type="number"
                min="5"
                max="60"
                value={availabilityHours}
                onChange={(e) => setAvailabilityHours(Number(e.target.value))}
                className="w-full px-3 py-1.5 text-sm bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-[#0070F3]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">CURRENT WORKLOAD (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={currentWorkload}
                onChange={(e) => setCurrentWorkload(Number(e.target.value))}
                className="w-full px-3 py-1.5 text-sm bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-[#0070F3]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">PREFERRED ROLE / DOMAIN</label>
            <input
              type="text"
              placeholder="e.g. Frontend Specialist, Backend Architect, Tech Lead"
              value={preferredRoles}
              onChange={(e) => setPreferredRoles(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-zinc-200 rounded-lg text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#0070F3]/20 focus:border-[#0070F3]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200/80">
            <button
              type="button"
              onClick={() => setIsAddSkillModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={addSkillMutation.isPending}
              className="px-5 py-2 text-xs font-medium bg-[#0070F3] hover:bg-[#0060DF] text-white rounded-lg disabled:opacity-50 transition-colors shadow-sm"
            >
              {addSkillMutation.isPending ? 'Registering...' : 'Save Skill'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Professional Profile Modal */}
      <Modal
        isOpen={isEditProfileModalOpen}
        onClose={() => setIsEditProfileModalOpen(false)}
        title="Edit Professional Profile"
      >
        <form onSubmit={handleProfileSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Professional Headline</label>
            <input
              type="text"
              placeholder="e.g. Senior Full-Stack Engineer & Cloud Architect"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-[#0070F3]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">GitHub Profile URL</label>
              <input
                type="text"
                placeholder="https://github.com/username"
                value={githubProfile}
                onChange={(e) => setGithubProfile(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-[#0070F3]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">LinkedIn Profile URL</label>
              <input
                type="text"
                placeholder="https://linkedin.com/in/username"
                value={linkedinProfile}
                onChange={(e) => setLinkedinProfile(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-[#0070F3]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Department</label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-[#0070F3]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Education</label>
              <input
                type="text"
                placeholder="e.g. B.Tech in Computer Science"
                value={education}
                onChange={(e) => setEducation(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-[#0070F3]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Collaboration Preferences</label>
            <input
              type="text"
              placeholder="e.g. Remote, Agile sprints, Async communication"
              value={collaborationPreferences}
              onChange={(e) => setCollaborationPreferences(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-[#0070F3]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Previous Projects & Portfolio Domains</label>
            <textarea
              rows={2}
              placeholder="Notable past systems, architectures, or domains worked in..."
              value={previousProjects}
              onChange={(e) => setPreviousProjects(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-[#0070F3]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Bio</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-[#0070F3]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100">
            <button
              type="button"
              onClick={() => setIsEditProfileModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-zinc-600 hover:text-zinc-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={updateProfileMutation.isPending}
              className="px-5 py-2 text-xs font-medium bg-[#0070F3] hover:bg-[#0060DF] text-white rounded-lg shadow-sm disabled:opacity-50"
            >
              {updateProfileMutation.isPending ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Settings;
