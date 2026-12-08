import React from 'react';
import { Users, FolderCheck, Share2, Palette, Layers } from 'lucide-react';
import { Admin, Project } from '../types';

interface StatsBarProps {
  admins: Admin[];
  projects: Project[];
}

export const StatsBar: React.FC<StatsBarProps> = ({ admins, projects }) => {
  const socialMediaCount = projects.filter((p) => p.projectType !== 'branding').length;
  const brandingCount = projects.filter((p) => p.projectType === 'branding').length;
  const avgProjectsPerAdmin = admins.length > 0 ? (projects.length / admins.length).toFixed(1) : '0';

  return (
    <div id="stats-summary-bar" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 my-6">
      <div id="stat-total-admins" className="bg-white p-4 rounded-2xl border border-zinc-200 shadow-xs flex items-center space-x-3.5">
        <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0">
          <Users className="w-5 h-5" />
        </div>
        <div>
          <p className="text-xs font-medium text-zinc-500">Total Admins</p>
          <p className="text-2xl font-black text-black tabular-nums">{admins.length}</p>
        </div>
      </div>

      <div id="stat-total-projects" className="bg-white p-4 rounded-2xl border border-zinc-200 shadow-xs flex items-center space-x-3.5">
        <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 border border-orange-100 flex items-center justify-center shrink-0">
          <FolderCheck className="w-5 h-5" />
        </div>
        <div>
          <p className="text-xs font-medium text-zinc-500">Total Projects</p>
          <p className="text-2xl font-black text-black tabular-nums">{projects.length}</p>
        </div>
      </div>

      <div id="stat-social-media-projects" className="bg-white p-4 rounded-2xl border border-zinc-200 shadow-xs flex items-center space-x-3.5">
        <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shrink-0">
          <Share2 className="w-5 h-5" />
        </div>
        <div>
          <p className="text-xs font-medium text-zinc-500">Social Media</p>
          <p className="text-2xl font-black text-emerald-600 tabular-nums">{socialMediaCount}</p>
        </div>
      </div>

      <div id="stat-branding-projects" className="bg-white p-4 rounded-2xl border border-zinc-200 shadow-xs flex items-center space-x-3.5">
        <div className="w-10 h-10 rounded-xl bg-pink-50 text-pink-600 border border-pink-100 flex items-center justify-center shrink-0">
          <Palette className="w-5 h-5" />
        </div>
        <div>
          <p className="text-xs font-medium text-zinc-500">Branding / One-time</p>
          <p className="text-2xl font-black text-pink-600 tabular-nums">{brandingCount}</p>
        </div>
      </div>

      <div id="stat-avg-per-admin" className="bg-white p-4 rounded-2xl border border-zinc-200 shadow-xs flex items-center space-x-3.5 col-span-2 sm:col-span-1">
        <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 border border-purple-100 flex items-center justify-center shrink-0">
          <Layers className="w-5 h-5" />
        </div>
        <div>
          <p className="text-xs font-medium text-zinc-500">Avg. / Admin</p>
          <p className="text-2xl font-black text-purple-600 tabular-nums">{avgProjectsPerAdmin}</p>
        </div>
      </div>
    </div>
  );
};
