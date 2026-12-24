'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CandidateShell } from '@/components/shared/candidate-shell';
import { ApiError } from '@/lib/api-client';
import {
  deleteCandidateResume,
  getCandidateProfile,
  updateCandidateProfile,
  uploadCandidateResumeMetadata,
} from '@/services/candidate';

export default function CandidateProfilePage() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['candidate-profile'], queryFn: getCandidateProfile });

  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [skillsInput, setSkillsInput] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );

  useEffect(() => {
    if (query.data) {
      setHeadline(query.data.headline ?? '');
      setBio(query.data.bio ?? '');
      setPhone(query.data.phone ?? '');
      setLocation(query.data.location ?? '');
      setPortfolioUrl(query.data.portfolioUrl ?? '');
      setLinkedinUrl(query.data.linkedinUrl ?? '');
      setGithubUrl(query.data.githubUrl ?? '');
      setSkillsInput(query.data.skills.join(', '));
    }
  }, [query.data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      updateCandidateProfile({
        headline,
        bio,
        phone,
        location,
        portfolioUrl: portfolioUrl || undefined,
        linkedinUrl: linkedinUrl || undefined,
        githubUrl: githubUrl || undefined,
        skills: skillsInput
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      }),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Profile updated successfully.' });
      void queryClient.invalidateQueries({ queryKey: ['candidate-profile'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Failed to update profile.',
      });
    },
  });

  const handleResumeSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await uploadCandidateResumeMetadata({
        fileName: file.name,
        contentType: file.type || 'application/pdf',
        sizeBytes: file.size,
      });
      setFeedback({ type: 'success', text: `Resume reference saved. ${res.note}` });
      void queryClient.invalidateQueries({ queryKey: ['candidate-profile'] });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Failed to save resume.',
      });
    }
  };

  return (
    <CandidateShell>
      <div className="max-w-2xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Candidate Profile</h1>
          <p className="mt-1 text-sm text-slate-600">
            Keep your skills, links, and resume details up to date.
          </p>
        </div>

        {feedback && (
          <div
            role="status"
            className={`flex items-start gap-2 rounded-lg border px-4 py-3 text-sm ${
              feedback.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-700'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700'
            }`}
          >
            {feedback.type === 'error' ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <input
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="Headline (e.g. Full-Stack TypeScript Engineer)"
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Short bio..."
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone"
              className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
            />
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location"
              className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <input
            value={skillsInput}
            onChange={(e) => setSkillsInput(e.target.value)}
            placeholder="Skills (comma-separated, e.g. TypeScript, NestJS, PostgreSQL)"
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="url"
              value={portfolioUrl}
              onChange={(e) => setPortfolioUrl(e.target.value)}
              placeholder="Portfolio URL"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="url"
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
              placeholder="LinkedIn URL"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="url"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="GitHub URL"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
          >
            {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Save profile
          </button>
        </form>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-navy-900">Resume</h2>
          <p className="mt-1 text-xs text-slate-500">
            PDF, DOC, or DOCX (max 10 MB). Uses development metadata adapter until private object
            storage is configured.
          </p>
          {query.data?.resumeUrl && (
            <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs">
              <span className="truncate text-slate-700">{query.data.resumeUrl}</span>
              <button
                type="button"
                onClick={async () => {
                  await deleteCandidateResume();
                  void queryClient.invalidateQueries({ queryKey: ['candidate-profile'] });
                }}
                className="font-medium text-red-600 hover:underline"
              >
                Remove
              </button>
            </div>
          )}
          <input
            type="file"
            accept=".pdf,.doc,.docx"
            onChange={handleResumeSelect}
            className="mt-3 block text-xs text-slate-600"
          />
        </div>
      </div>
    </CandidateShell>
  );
}
