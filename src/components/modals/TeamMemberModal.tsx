import React, { useState, useEffect } from 'react';
import { X, Users, Save, Phone, Building2, Mail, MapPin, Briefcase } from 'lucide-react';
import { TeamMember } from '../../types';

interface TeamMemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (memberData: Omit<TeamMember, 'id' | 'createdAt'> & { id?: string }) => void;
  initialMember?: TeamMember | null;
}

const COMMON_DESIGNATIONS = [
  'Account Manager',
  'Social Media Strategist',
  'Content Creator',
  'Graphic Designer',
  'Video Editor',
  'Creative Director',
  'Performance Marketer',
  'Operations Coordinator',
];

export const TeamMemberModal: React.FC<TeamMemberModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialMember,
}) => {
  const [name, setName] = useState('');
  const [designation, setDesignation] = useState('');
  const [contactPersonal, setContactPersonal] = useState('');
  const [contactOffice, setContactOffice] = useState('');
  const [mailId, setMailId] = useState('');
  const [address, setAddress] = useState('');

  useEffect(() => {
    if (initialMember) {
      setName(initialMember.name || '');
      setDesignation(initialMember.designation || '');
      setContactPersonal(initialMember.contactPersonal || '');
      setContactOffice(initialMember.contactOffice || '');
      setMailId(initialMember.mailId || '');
      setAddress(initialMember.address || '');
    } else {
      setName('');
      setDesignation('');
      setContactPersonal('');
      setContactOffice('');
      setMailId('');
      setAddress('');
    }
  }, [initialMember, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !designation.trim()) return;

    onSave({
      id: initialMember?.id,
      name: name.trim(),
      designation: designation.trim(),
      contactPersonal: contactPersonal.trim(),
      contactOffice: contactOffice.trim(),
      mailId: mailId.trim(),
      address: address.trim(),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        id="team-member-modal"
        className="bg-white border border-zinc-200 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden my-8 animate-fadeIn"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 bg-zinc-50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 border border-orange-200 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-black">
                {initialMember ? 'Edit Team Member Details' : 'Add Team Member'}
              </h2>
              <p className="text-xs text-zinc-500">
                Record name, designation, personal &amp; office numbers, email, and address
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-black p-1 rounded-lg hover:bg-zinc-200 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* Name */}
          <div>
            <label
              htmlFor="team-name-input"
              className="block text-xs font-bold text-zinc-700 mb-1"
            >
              Name *
            </label>
            <input
              id="team-name-input"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Arjun Menon"
              className="w-full px-3 py-2 text-sm bg-zinc-50 border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white text-black placeholder-zinc-400 font-semibold"
            />
          </div>

          {/* Designation */}
          <div>
            <label
              htmlFor="team-designation-input"
              className="block text-xs font-bold text-zinc-700 mb-1"
            >
              Designation *
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-zinc-400">
                <Briefcase className="w-4 h-4 text-orange-500" />
              </div>
              <input
                id="team-designation-input"
                type="text"
                required
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="e.g. Account Manager, Graphic Designer..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-zinc-50 border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white text-black placeholder-zinc-400 font-semibold"
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {COMMON_DESIGNATIONS.map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setDesignation(role)}
                  className={`text-[11px] px-2.5 py-1 rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    designation === role
                      ? 'bg-orange-50 text-orange-700 border-orange-300 font-bold'
                      : 'bg-zinc-50 text-zinc-600 border-zinc-200 hover:border-orange-300'
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
          </div>

          {/* Contact No. Personal & Contact No. Office */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="team-contact-personal-input"
                className="block text-xs font-bold text-zinc-700 mb-1"
              >
                Contact No. Personal *
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-zinc-400">
                  <Phone className="w-3.5 h-3.5 text-orange-500" />
                </div>
                <input
                  id="team-contact-personal-input"
                  type="tel"
                  required
                  value={contactPersonal}
                  onChange={(e) => setContactPersonal(e.target.value)}
                  placeholder="e.g. +91 98765 43210"
                  className="w-full pl-9 pr-3 py-2 text-sm bg-zinc-50 border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white text-black font-mono font-semibold placeholder-zinc-400"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="team-contact-office-input"
                className="block text-xs font-bold text-zinc-700 mb-1"
              >
                Contact No. Office
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-zinc-400">
                  <Building2 className="w-3.5 h-3.5 text-orange-500" />
                </div>
                <input
                  id="team-contact-office-input"
                  type="tel"
                  value={contactOffice}
                  onChange={(e) => setContactOffice(e.target.value)}
                  placeholder="e.g. +91 80 4123 9000"
                  className="w-full pl-9 pr-3 py-2 text-sm bg-zinc-50 border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white text-black font-mono font-semibold placeholder-zinc-400"
                />
              </div>
            </div>
          </div>

          {/* Mail ID */}
          <div>
            <label
              htmlFor="team-mail-input"
              className="block text-xs font-bold text-zinc-700 mb-1"
            >
              Mail ID *
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-zinc-400">
                <Mail className="w-4 h-4 text-orange-500" />
              </div>
              <input
                id="team-mail-input"
                type="email"
                required
                value={mailId}
                onChange={(e) => setMailId(e.target.value)}
                placeholder="e.g. name@speakerbox.in"
                className="w-full pl-9 pr-3 py-2 text-sm bg-zinc-50 border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white text-black placeholder-zinc-400 font-medium"
              />
            </div>
          </div>

          {/* Address */}
          <div>
            <label
              htmlFor="team-address-input"
              className="block text-xs font-bold text-zinc-700 mb-1"
            >
              Address *
            </label>
            <div className="relative">
              <div className="absolute top-2.5 left-3 pointer-events-none text-zinc-400">
                <MapPin className="w-4 h-4 text-orange-500" />
              </div>
              <textarea
                id="team-address-input"
                rows={3}
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street, Area, City, State, PIN Code"
                className="w-full pl-9 pr-3 py-2 text-sm bg-zinc-50 border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white text-black placeholder-zinc-400 font-medium resize-none"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-zinc-700 hover:text-black bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors cursor-pointer border border-zinc-300"
            >
              Cancel
            </button>
            <button
              id="save-team-member-btn"
              type="submit"
              className="px-5 py-2 text-xs font-bold text-white bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 rounded-lg transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{initialMember ? 'Update Member' : 'Save Team Member'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
