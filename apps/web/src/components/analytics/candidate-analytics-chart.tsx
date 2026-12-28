'use client';

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface CandidateScoreTrendChartProps {
  data: Array<{ date: string; percentage: number; assessment?: string }>;
}

export function CandidateScoreTrendChart({ data }: CandidateScoreTrendChartProps) {
  return (
    <div className="mt-4 h-72">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" />
          <XAxis dataKey="date" fontSize={12} stroke="#94A3B8" />
          <YAxis domain={[0, 100]} fontSize={12} stroke="#94A3B8" />
          <Tooltip />
          <Line
            type="monotone"
            dataKey="percentage"
            stroke="#7C5CFF"
            strokeWidth={2.5}
            dot={{ fill: '#38BDF8', r: 4, strokeWidth: 0 }}
            activeDot={{ fill: '#7C5CFF', r: 6 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
