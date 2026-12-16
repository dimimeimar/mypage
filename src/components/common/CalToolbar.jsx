import { ChevronLeft, ChevronRight } from 'lucide-react';

/* Toolbar ημερολογίου (αντικαθιστά το προεπιλεγμένο του react-big-calendar). Κοινό για μαθητές και διαχείριση. */
const CalToolbar = ({ label, onNavigate, onView, view, views, localizer: { messages } }) => (
  <div className="cal-toolbar">
    <div className="cal-toolbar__nav">
      <button type="button" onClick={() => onNavigate('PREV')} aria-label={messages.previous}><ChevronLeft size={18} /></button>
      <button type="button" className="cal-toolbar__today" onClick={() => onNavigate('TODAY')}>{messages.today}</button>
      <button type="button" onClick={() => onNavigate('NEXT')} aria-label={messages.next}><ChevronRight size={18} /></button>
    </div>
    <div className="cal-toolbar__label">{label}</div>
    <div className="cal-toolbar__views" role="tablist">
      {views.map((v) => (
        <button key={v} type="button" role="tab" aria-selected={view === v} className={view === v ? 'is-active' : ''} onClick={() => onView(v)}>
          {messages[v]}
        </button>
      ))}
    </div>
  </div>
);

export default CalToolbar;
