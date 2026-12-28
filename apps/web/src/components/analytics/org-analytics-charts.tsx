'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const PIE_COLORS = ['#22C55E', '#EF4444', '#F59E0B'];

interface OrgScoreChartProps {
  data: Array<{ range: string; count: number }>;
}

export function OrgScoreDistributionChart({ data }: OrgScoreChartProps) {
  return (
    <div className="mt-4 h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" />
          <XAxis dataKey="range" fontSize={12} stroke="#94A3B8" />
          <YAxis allowDecimals={false} fontSize={12} stroke="#94A3B8" />
          <Tooltip />
          <Bar dataKey="count" fill="#7C5CFF" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

interface OrgPassFailChartProps {
  data: Array<{ name: string; value: number }>;
}

export function OrgPassFailChart({ data }: OrgPassFailChartProps) {
  return (
    <div className="mt-4 h-64">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={48}
            outerRadius={82}
            paddingAngle={3}
          >
            {data.map((_, idx) => (
              <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
            ))}
          </Pie>
          <Legend />
          <Tooltip />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
