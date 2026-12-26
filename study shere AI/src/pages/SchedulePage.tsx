import React, { useState } from 'react';
import { CalendarDays, Clock, MapPin, Plus, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';

const DAYS = [
  { dow: 1, label: 'Monday' },
  { dow: 2, label: 'Tuesday' },
  { dow: 3, label: 'Wednesday' },
  { dow: 4, label: 'Thursday' },
  { dow: 5, label: 'Friday' },
  { dow: 6, label: 'Saturday' },
  { dow: 0, label: 'Sunday' },
];

export const SchedulePage: React.FC = () => {
  const { workspace, refreshWorkspace, notify } = useApp();
  const [showAdd, setShowAdd] = useState(false);

  const [courseCode, setCourseCode] = useState('CS 329');
  const [courseName, setCourseName] = useState('Machine Learning & Neural Systems');
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:30');
  const [location, setLocation] = useState('Gates Hall 104');
  const [classType, setClassType] = useState('Lecture');
  const [color, setColor] = useState('#8B5CF6');

  const schedule = workspace?.schedule || [];
  const todayDow = new Date().getDay();

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createScheduleClass({
        course_code: courseCode,
        course_name: courseName,
        day_of_week: Number(dayOfWeek),
        start_time: startTime,
        end_time: endTime,
        location,
        class_type: classType,
        color,
      });
      setShowAdd(false);
      await refreshWorkspace();
      notify('Class added to weekly timetable', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to add class', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    await api.deleteScheduleClass(id);
    await refreshWorkspace();
    notify('Class removed from schedule', 'info');
  };

  return (
    <div className="space-y-5">
      <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
            <CalendarDays className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">Weekly Class Timetable</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Today&apos;s column is highlighted automatically so you stay synced with lectures, labs, and seminars.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500"
        >
          <Plus className="h-4 w-4" />
          Add Class
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleAdd} className="glass-panel space-y-4 rounded-2xl p-6">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold">Add Class Session</h3>
            <button type="button" onClick={() => setShowAdd(false)}>
              <X className="h-4 w-4 text-[var(--text-muted)]" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <input
              required
              value={courseCode}
              onChange={(e) => setCourseCode(e.target.value)}
              placeholder="Course Code"
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
            />
            <input
              required
              value={courseName}
              onChange={(e) => setCourseName(e.target.value)}
              placeholder="Course Name"
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm md:col-span-2"
            />
            <select
              value={dayOfWeek}
              onChange={(e) => setDayOfWeek(Number(e.target.value))}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
            >
              {DAYS.map((d) => (
                <option key={d.dow} value={d.dow}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
            <input
              type="time"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
            />
            <input
              type="time"
              required
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
            />
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Room / Link"
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
            />
            <input
              value={classType}
              onChange={(e) => setClassType(e.target.value)}
              placeholder="Lecture / Lab"
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
            />
            <div className="flex items-center gap-2">
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-9 w-12 rounded" />
              <button type="submit" className="flex-1 rounded-xl bg-violet-600 py-2 text-xs font-semibold text-white">
                Save
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
        {DAYS.slice(0, 5).map((day) => {
          const items = schedule.filter((s) => s.day_of_week === day.dow);
          const isToday = day.dow === todayDow;
          return (
            <div
              key={day.dow}
              className={`glass-panel rounded-2xl p-4 ${
                isToday ? 'border-violet-500/45 shadow-[0_0_28px_-12px_rgba(139,92,246,0.5)]' : ''
              }`}
            >
              <div className="mb-3 flex items-center justify-between border-b border-[var(--border-hairline)] pb-2.5">
                <span className="font-display text-sm font-bold text-[var(--text-primary)]">{day.label}</span>
                {isToday && (
                  <span className="rounded-full bg-violet-500/20 px-2 py-0.5 text-[10px] font-semibold text-violet-300">
                    Today
                  </span>
                )}
              </div>

              <div className="space-y-2.5">
                {items.map((cls) => (
                  <div
                    key={cls.id}
                    className="group relative rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-[var(--text-primary)]">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: cls.color }} />
                        {cls.course_code}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDelete(cls.id)}
                        className="opacity-0 transition group-hover:opacity-100 text-[var(--text-muted)] hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-[var(--text-primary)]">{cls.course_name}</p>
                    <div className="mt-2 space-y-1 text-[11px] text-[var(--text-muted)]">
                      <div className="flex items-center gap-1 font-mono-num">
                        <Clock className="h-3 w-3" />
                        {cls.start_time} – {cls.end_time}
                      </div>
                      <div className="flex items-center gap-1 truncate">
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span className="truncate">{cls.location}</span>
                      </div>
                    </div>
                  </div>
                ))}
                {items.length === 0 && (
                  <p className="py-6 text-center text-xs text-[var(--text-muted)]">No classes</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
