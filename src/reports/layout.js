import { SECTIONS, levelLabel, progressLabel } from '../../shared/progressReports.js';

// The fixed form every progress report takes, used by the page, the PDF and the Word file.
const dateLabel = (value) => new Date(`${value}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

export function attendanceLabel({ taught, scheduled } = {}) {
  if (Number.isInteger(scheduled) && scheduled > 0) return `${Math.min(taught ?? 0, scheduled)} of ${scheduled} scheduled lessons`;
  if (Number.isInteger(taught)) return `${taught} lesson${taught === 1 ? '' : 's'}`;
  return '';
}

export function reportForm(report) {
  return {
    title: 'Progress Report',
    period: `${dateLabel(report.from)} to ${dateLabel(report.to)}`,
    details: [
      ['Student', report.student],
      ['Tutor', report.tutorName],
      ['Overall progress', progressLabel(report.progress)],
      ['Attendance', attendanceLabel(report.attendance)],
    ].filter(([, value]) => value),
    skills: (report.skills || []).map((skill) => [skill.name, levelLabel(skill.level)]),
    sections: SECTIONS.map((section) => ({ ...section, value: report.sections?.[section.id] || (section.list ? [] : '') }))
      .filter((section) => (section.list ? section.value.length : section.value)),
  };
}

export const fileName = (report, extension) => `Progress report - ${report.student.replace(/[\\/:*?"<>|]+/g, '').trim() || 'student'} - ${report.to}.${extension}`;
