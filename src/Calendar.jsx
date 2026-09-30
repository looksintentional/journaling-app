import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const iso = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const label = (date, options) => date.toLocaleDateString('en-US', options);

export default function Calendar({ chosenDate, onChoose, entries }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => new Date());
  const week = useMemo(() => {
    const start = new Date();
    start.setDate(start.getDate() - start.getDay());
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return date;
    });
  }, []);
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const days = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(first);
    date.setDate(1 - first.getDay() + index);
    return date;
  });

  return <div className={`calendar-anchor ${open ? 'expanded' : ''}`} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)} onFocus={() => setOpen(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <div className="calendar" aria-label="This week">{week.map(date => {
      const value = iso(date);
      return <button className={chosenDate === value ? 'active' : ''} key={value} onClick={() => onChoose(value)}><small>{label(date, { weekday: 'narrow' })}</small><strong>{date.getDate()}</strong></button>;
    })}</div>
    <div className="calendar-reveal" aria-hidden={!open} inert={!open ? true : undefined}><div className="calendar-reveal-inner"><div className="month-header"><b>{label(month, { month: 'long', year: 'numeric' })}</b><div><button aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft size={17} /></button><button aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight size={17} /></button></div></div><div className="month-grid">{'SMTWTFS'.split('').map((letter, index) => <span key={index}>{letter}</span>)}{days.map(date => {
      const value = iso(date);
      return <button key={value} className={`${date.getMonth() !== month.getMonth() ? 'outside' : ''} ${chosenDate === value ? 'active' : ''}`} onClick={() => { onChoose(value); setOpen(false); }} aria-label={label(date, { weekday: 'long', month: 'long', day: 'numeric' })}>{date.getDate()}{entries.some(entry => entry.date === value) && <i />}</button>;
    })}</div></div></div>
  </div>;
}
