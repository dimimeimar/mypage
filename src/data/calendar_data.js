// Κείμενο της σελίδας Calendar, οργανωμένο ανά γλώσσα.
// Χρήση: const t = calendarData[language] || calendarData.el;

export const calendarData = {
  el: {
    loading: 'Φόρτωση ημερολογίου...',
    hero: {
      title: 'Πρόγραμμα & Κράτηση',
      subtitle: 'Επιλέξτε μια κενή ώρα στο ημερολόγιο για να κλείσετε μάθημα'
    },
    cardHeader: {
      title: 'Επιλέξτε Ημερομηνία & Ώρα',
      timezone: 'Ώρα Ελλάδας (EET)'
    },
    calendarMessages: {
      next: 'Επόμενο',
      previous: 'Προηγούμενο',
      today: 'Σήμερα',
      month: 'Μήνας',
      week: 'Εβδομάδα',
      day: 'Ημέρα',
      agenda: 'Ατζέντα',
      date: 'Ημερομηνία',
      time: 'Ώρα',
      event: 'Μάθημα',
      noEventsInRange: 'Δεν υπάρχουν μαθήματα σε αυτό το διάστημα',
      showMore: (total) => `+${total} ακόμα`
    },
    legend: [
      { key: 'admin', label: 'Κλεισμένο (Εγώ)' },
      { key: 'verified_user', label: 'Κλεισμένο (Μαθητής)' },
      { key: 'pending_request', label: 'Σε Αναμονή' },
      { key: 'available', label: 'Διαθέσιμο' }
    ],
    infoBox: {
      title: 'Πώς λειτουργεί;',
      items: [
        'Κάντε κλικ σε μια κενή θέση για να ξεκινήσετε κράτηση',
        'Κάντε κλικ σε υπάρχον μάθημα για λεπτομέρειες',
        'Αν κάνατε λάθος, μπορείτε να ακυρώσετε την κράτηση μέσα σε 10 λεπτά. Για αλλαγές αργότερα, επικοινωνήστε μαζί μου'
      ]
    },
    undo: {
      booked: 'Η κράτησή σας επιβεβαιώθηκε',
      requested: 'Το αίτημά σας στάλθηκε',
      window: 'Μπορείτε να την ακυρώσετε για ακόμα',
      button: 'Ακύρωση κράτησης',
      working: 'Ακύρωση...',
      done: 'Η κράτηση ακυρώθηκε.',
      closed: 'Το χρονικό όριο ακύρωσης έληξε. Επικοινωνήστε μαζί μου για αλλαγές.',
      failed: 'Η ακύρωση δεν ολοκληρώθηκε. Δοκιμάστε ξανά.',
      dismiss: 'Κλείσιμο'
    },
    signInHint: { text: 'Έχετε δικαίωμα άμεσης κράτησης;', link: 'Σύνδεση' },
    alerts: {
      overlapSelect: 'Αυτή η ώρα είναι ήδη κλεισμένη. Παρακαλώ επιλέξτε άλλη.',
      overlapSubmit: 'Αυτή η ώρα έχει ήδη κλειστεί. Παρακαλώ επιλέξτε άλλη.',
      pastTime: 'Αυτή η ώρα έχει ήδη περάσει. Παρακαλώ επιλέξτε μελλοντική ώρα.',
      genericError: 'Κάτι πήγε στραβά. Παρακαλώ δοκιμάστε ξανά.'
    },
    sync: {
      loading: 'Φόρτωση προγράμματος...',
      retrying: 'Το πρόγραμμα δεν φόρτωσε πλήρως. Γίνεται νέα προσπάθεια...',
      retryButton: 'Δοκιμή τώρα',
      blocked: 'Το πρόγραμμα φορτώνει ακόμα. Δοκιμάστε ξανά σε λίγα δευτερόλεπτα.'
    },
    bookButton: 'Νέα κράτηση',
    eventLabels: { busy: 'Κλεισμένο', pending: 'Σε αναμονή' },
    directBanner: 'Έχετε δικαίωμα άμεσης κράτησης: οι ώρες που κλείνετε (τουλάχιστον 48 ώρες νωρίτερα) επιβεβαιώνονται αυτόματα. Αν το email σας είναι Gmail, θα λάβετε πρόσκληση στο Google Calendar.',
    emailNotesFallback: 'Καμία',
    booking: {
      dateLocale: 'el-GR',
      title: 'Κλείσιμο Μαθήματος',
      verifiedBadge: 'Επιβεβαιωμένος Μαθητής - Άμεση Κράτηση',
      titleLabel: 'Τίτλος Κράτησης *',
      titlePlaceholder: "π.χ. Γιώργης - Φυσική Β' Λυκείου",
      emailLabel: 'Email *',
      emailHint: 'Το email χρησιμοποιείται για την επιβεβαίωση της κράτησης',
      timeSectionTitle: 'Ώρες Μαθήματος',
      dateLabel: 'Ημερομηνία',
      startLabel: 'Έναρξη',
      endLabel: 'Λήξη',
      durationLabel: 'Διάρκεια:',
      hourUnit: 'ώρα',
      hoursUnit: 'ώρες',
      minutesUnit: 'λεπτά',
      repeatLabel: 'Επανάληψη',
      repeatOnce: 'Μία φορά',
      repeatWeekly: (weeks, label) => `Κάθε εβδομάδα, ${label} (${weeks} μαθήματα)`,
      repeatPeriods: [[4, '1 μήνα'], [8, '2 μήνες'], [13, '3 μήνες'], [17, '4 μήνες'], [26, '6 μήνες']],
      repeatUntil: (day, last) => `Κάθε ${day} ίδια ώρα, μέχρι ${last}. Όσες εβδομάδες είναι ήδη πιασμένες παραλείπονται.`,
      repeatLogin: 'Για εβδομαδιαία επανάληψη συνδεθείτε με Google.',
      seriesResult: (ok, total, skipped) => `Κλείστηκαν ${ok} από ${total} μαθήματα.${skipped ? `\nΠιασμένες ώρες που παραλείφθηκαν: ${skipped}` : ''}\nΘα λάβετε email επιβεβαίωσης.`,
      seriesNone: 'Καμία από τις εβδομάδες δεν ήταν ελεύθερη. Διαλέξτε άλλη ώρα.',
      seriesTooMany: 'Έχετε ήδη πολλά αιτήματα σε αναμονή. Περιμένετε να εγκριθούν και δοκιμάστε ξανά.',
      notesLabel: 'Σημειώσεις (προαιρετικό)',
      notesPlaceholder: 'Επιπλέον πληροφορίες...',
      cancelButton: 'Ακύρωση',
      submitButton: 'Κλείσιμο Μαθήματος',
      submitPendingButton: 'Αποστολή Αίτησης',
      submittingButton: 'Υποβολή...',
      directTooSoon: 'Άμεση κράτηση γίνεται όταν η ώρα απέχει τουλάχιστον 48 ώρες. Για πιο κοντινή ώρα θα σταλεί αίτημα και θα το εγκρίνω εγώ.',
      infoNote: 'Η αίτησή σας θα εξεταστεί και θα λάβετε επιβεβαίωση σύντομα',
      validation: {
        emailRequired: 'Το email είναι υποχρεωτικό',
        emailInvalid: 'Μη έγκυρο email',
        titleRequired: 'Ο τίτλος είναι υποχρεωτικός',
        timeRequired: 'Επιλέξτε ώρες έναρξης και λήξης',
        timeOrder: 'Η ώρα λήξης πρέπει να είναι μετά την έναρξη',
        pastTime: 'Η ώρα έναρξης έχει ήδη περάσει. Διαλέξτε μελλοντική ημερομηνία ή ώρα',
        minDuration: 'Το μάθημα πρέπει να διαρκεί τουλάχιστον 30 λεπτά',
        maxDuration: 'Το μάθημα δεν μπορεί να διαρκεί περισσότερο από 4 ώρες',
        submitError: 'Κάτι πήγε στραβά. Παρακαλώ δοκιμάστε ξανά.'
      }
    }
  },

  en: {
    loading: 'Loading calendar...',
    hero: {
      title: 'Schedule & Booking',
      subtitle: 'Select an available time slot on the calendar to book a lesson'
    },
    cardHeader: {
      title: 'Select Date & Time',
      timezone: 'Greece Time (EET)'
    },
    calendarMessages: {
      next: 'Next',
      previous: 'Previous',
      today: 'Today',
      month: 'Month',
      week: 'Week',
      day: 'Day',
      agenda: 'Agenda',
      date: 'Date',
      time: 'Time',
      event: 'Lesson',
      noEventsInRange: 'There are no lessons in this range',
      showMore: (total) => `+${total} more`
    },
    legend: [
      { key: 'admin', label: 'Booked (Me)' },
      { key: 'verified_user', label: 'Booked (Student)' },
      { key: 'pending_request', label: 'Pending' },
      { key: 'available', label: 'Available' }
    ],
    infoBox: {
      title: 'How it works',
      items: [
        'Click an empty slot to start a booking',
        'Click an existing lesson for details',
        'If you made a mistake, you can cancel the booking within 10 minutes. For later changes, please contact me'
      ]
    },
    undo: {
      booked: 'Your booking is confirmed',
      requested: 'Your request has been sent',
      window: 'You can still cancel it for',
      button: 'Cancel booking',
      working: 'Cancelling...',
      done: 'The booking was cancelled.',
      closed: 'The cancellation window has closed. Please contact me for changes.',
      failed: 'The cancellation did not complete. Please try again.',
      dismiss: 'Close'
    },
    signInHint: { text: 'Do you have direct booking access?', link: 'Sign in' },
    alerts: {
      overlapSelect: 'This time slot is already booked. Please choose another.',
      overlapSubmit: 'This time slot has already been booked. Please choose another.',
      pastTime: 'That time has already passed. Please choose a future time.',
      genericError: 'Something went wrong. Please try again.'
    },
    sync: {
      loading: 'Loading schedule...',
      retrying: 'The schedule did not load fully. Trying again...',
      retryButton: 'Retry now',
      blocked: 'The schedule is still loading. Please try again in a few seconds.'
    },
    bookButton: 'New booking',
    eventLabels: { busy: 'Booked', pending: 'Pending' },
    directBanner: 'You have direct booking access: lessons you book (at least 48 hours ahead) are confirmed automatically. If your email is Gmail, you will receive a Google Calendar invitation.',
    emailNotesFallback: 'None',
    booking: {
      dateLocale: 'en-US',
      title: 'Book a Lesson',
      verifiedBadge: 'Verified Student - Instant Booking',
      titleLabel: 'Booking Title *',
      titlePlaceholder: 'e.g. George - Physics Grade 11',
      emailLabel: 'Email *',
      emailHint: 'Your email is used to confirm the booking',
      timeSectionTitle: 'Lesson Time',
      dateLabel: 'Date',
      startLabel: 'Start',
      endLabel: 'End',
      durationLabel: 'Duration:',
      hourUnit: 'hour',
      hoursUnit: 'hours',
      minutesUnit: 'minutes',
      repeatLabel: 'Repeat',
      repeatOnce: 'Just once',
      repeatWeekly: (weeks, label) => `Every week, ${label} (${weeks} lessons)`,
      repeatPeriods: [[4, '1 month'], [8, '2 months'], [13, '3 months'], [17, '4 months'], [26, '6 months']],
      repeatUntil: (day, last) => `Every ${day} at the same time, until ${last}. Weeks that are already taken are skipped.`,
      repeatLogin: 'Sign in with Google to repeat weekly.',
      seriesResult: (ok, total, skipped) => `${ok} of ${total} lessons booked.${skipped ? `\nTaken times that were skipped: ${skipped}` : ''}\nYou will get a confirmation email.`,
      seriesNone: 'None of those weeks were free. Choose another time.',
      seriesTooMany: 'You already have many requests waiting. Wait for them to be approved and try again.',
      notesLabel: 'Notes (optional)',
      notesPlaceholder: 'Additional information...',
      cancelButton: 'Cancel',
      submitButton: 'Book Lesson',
      submitPendingButton: 'Send Request',
      submittingButton: 'Submitting...',
      directTooSoon: 'Instant booking works when the lesson is at least 48 hours away. For a closer time a request will be sent and I will approve it.',
      infoNote: "Your request will be reviewed and you'll receive a confirmation shortly",
      validation: {
        emailRequired: 'Email is required',
        emailInvalid: 'Invalid email',
        titleRequired: 'Title is required',
        timeRequired: 'Select start and end times',
        timeOrder: 'End time must be after start time',
        pastTime: 'The start time has already passed. Choose a future date or time',
        minDuration: 'The lesson must last at least 30 minutes',
        maxDuration: 'The lesson cannot last more than 4 hours',
        submitError: 'Something went wrong. Please try again.'
      }
    }
  }
};

// Χρώματα ανά status - ίδια keys με το legend, χρησιμοποιούνται και στο eventStyleGetter
export const STATUS_COLORS = {
  admin: '#1a1a1a',
  verified_user: '#2d7a7a',
  pending_request: '#d4a853',
  available: '#5a8a72'
};