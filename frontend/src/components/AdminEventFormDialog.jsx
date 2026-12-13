import { useId, useRef, useState } from 'react';
import { useDialogAction } from '../hooks/useDialogAction.js';
import { createEvent, updateEvent } from '../services/eventsApi.js';
import { getStoredToken } from '../services/sessionStorage.js';
import { toDateTimeLocalInput, validateEventForm } from '../utils/adminEventValidation.js';
import Alert from './ui/Alert.jsx';
import FormField, { inputClassName } from './ui/FormField.jsx';
import ModalDialog from './ui/ModalDialog.jsx';

function buildInitialValues(event) {
  if (!event) {
    return {
      event_code: '',
      name: '',
      venue: '',
      category: '',
      date_time: '',
      ticket_price: '',
      available_seats: '',
    };
  }
  return {
    event_code: event.event_code ?? '',
    name: event.name ?? '',
    venue: event.venue ?? '',
    category: event.category ?? '',
    date_time: toDateTimeLocalInput(event.date_time),
    ticket_price: event.ticket_price !== undefined && event.ticket_price !== null ? String(event.ticket_price) : '',
    available_seats:
      event.available_seats !== undefined && event.available_seats !== null ? String(event.available_seats) : '',
  };
}

export default function AdminEventFormDialog({ event, onClose, onSaved, onUnauthorized }) {
  const isEditMode = Boolean(event);
  const titleId = useId();
  const baseId = useId();
  const codeInputRef = useRef(null);

  const [values, setValues] = useState(() => buildInitialValues(event));
  const [fieldErrors, setFieldErrors] = useState({});
  const { errorMessage, setErrorMessage, clearError, isSubmitting, runAction } = useDialogAction({
    defaultErrorMessage: `Unable to ${isEditMode ? 'update' : 'create'} the event. Please try again.`,
    onUnauthorized,
  });

  const handleFieldChange = (field) => (changeEvent) => {
    const nextValue = changeEvent.target.value;
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
    if (errorMessage) {
      clearError();
    }
  };

  const handleSubmit = async (submitEvent) => {
    submitEvent.preventDefault();

    const validation = validateEventForm(values);
    if (!validation.payload) {
      setFieldErrors(validation.fieldErrors);
      setErrorMessage(validation.formError);
      return;
    }

    setFieldErrors({});
    // Keep sub-millisecond precision from the API for unrelated edits.
    if (isEditMode && values.date_time === toDateTimeLocalInput(event.date_time)) {
      validation.payload.date_time = event.date_time;
    }
    await runAction(async () => {
      const token = getStoredToken();
      const saved = isEditMode
        ? await updateEvent(token, event.id, validation.payload)
        : await createEvent(token, validation.payload);
      await onSaved(saved, isEditMode ? 'updated' : 'created');
    });
  };

  const fieldId = (name) => `${baseId}-${name}`;
  const errorId = (name) => `${baseId}-${name}-error`;

  return (
    <ModalDialog
      titleId={titleId}
      isBusy={isSubmitting}
      initialFocusRef={codeInputRef}
      onClose={onClose}
      maxWidthClass="max-w-xl"
    >
      <div className="border-b border-sky-900/15 pb-4">
        <span className="inline-flex items-center rounded-full border border-sky-300 bg-sky-100/90 px-2.5 py-0.5 text-xs font-bold text-sky-900">
          {isEditMode ? 'Edit Event' : 'New Event'}
        </span>
        <h3 id={titleId} className="mt-2 text-xl font-bold tracking-tight text-slate-900">
          {isEditMode ? `Update ${event.name}` : 'Create a New Event'}
        </h3>
        <p className="mt-1 text-sm text-slate-700">
          All timestamps are stored and displayed in UTC. Seat counts and prices are verified on the server.
        </p>
      </div>

      {errorMessage && (
        <Alert variant="error" className="mt-4">
          {errorMessage}
        </Alert>
      )}

      <form noValidate onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            label="Event code"
            htmlFor={fieldId('event_code')}
            error={fieldErrors.event_code}
            errorId={errorId('event_code')}
          >
            <input
              ref={codeInputRef}
              id={fieldId('event_code')}
              name="event_code"
              type="text"
              placeholder="e.g. JAZZ-2027"
              value={values.event_code}
              onChange={handleFieldChange('event_code')}
              aria-invalid={Boolean(fieldErrors.event_code)}
              aria-describedby={fieldErrors.event_code ? errorId('event_code') : undefined}
              className={inputClassName(Boolean(fieldErrors.event_code))}
            />
          </FormField>

          <FormField
            label="Category"
            htmlFor={fieldId('category')}
            error={fieldErrors.category}
            errorId={errorId('category')}
          >
            <input
              id={fieldId('category')}
              name="category"
              type="text"
              placeholder="e.g. Music"
              value={values.category}
              onChange={handleFieldChange('category')}
              aria-invalid={Boolean(fieldErrors.category)}
              aria-describedby={fieldErrors.category ? errorId('category') : undefined}
              className={inputClassName(Boolean(fieldErrors.category))}
            />
          </FormField>
        </div>

        <FormField label="Event name" htmlFor={fieldId('name')} error={fieldErrors.name} errorId={errorId('name')}>
          <input
            id={fieldId('name')}
            name="name"
            type="text"
            placeholder="e.g. Midnight Jazz Gala"
            value={values.name}
            onChange={handleFieldChange('name')}
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={fieldErrors.name ? errorId('name') : undefined}
            className={inputClassName(Boolean(fieldErrors.name))}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            label="Venue"
            htmlFor={fieldId('venue')}
            error={fieldErrors.venue}
            errorId={errorId('venue')}
          >
            <input
              id={fieldId('venue')}
              name="venue"
              type="text"
              placeholder="e.g. City Arena"
              value={values.venue}
              onChange={handleFieldChange('venue')}
              aria-invalid={Boolean(fieldErrors.venue)}
              aria-describedby={fieldErrors.venue ? errorId('venue') : undefined}
              className={inputClassName(Boolean(fieldErrors.venue))}
            />
          </FormField>

          <FormField
            label="Date and time (UTC)"
            htmlFor={fieldId('date_time')}
            error={fieldErrors.date_time}
            errorId={errorId('date_time')}
          >
            <input
              id={fieldId('date_time')}
              name="date_time"
              type="datetime-local"
              step={values.date_time.includes('.') ? '0.001' : '1'}
              value={values.date_time}
              onChange={handleFieldChange('date_time')}
              aria-invalid={Boolean(fieldErrors.date_time)}
              aria-describedby={fieldErrors.date_time ? errorId('date_time') : undefined}
              className={inputClassName(Boolean(fieldErrors.date_time))}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            label="Ticket price (₹)"
            htmlFor={fieldId('ticket_price')}
            error={fieldErrors.ticket_price}
            errorId={errorId('ticket_price')}
          >
            <input
              id={fieldId('ticket_price')}
              name="ticket_price"
              type="number"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={values.ticket_price}
              onChange={handleFieldChange('ticket_price')}
              aria-invalid={Boolean(fieldErrors.ticket_price)}
              aria-describedby={fieldErrors.ticket_price ? errorId('ticket_price') : undefined}
              className={inputClassName(Boolean(fieldErrors.ticket_price))}
            />
          </FormField>

          <FormField
            label="Available seats"
            htmlFor={fieldId('available_seats')}
            error={fieldErrors.available_seats}
            errorId={errorId('available_seats')}
          >
            <input
              id={fieldId('available_seats')}
              name="available_seats"
              type="number"
              min="0"
              step="1"
              placeholder="100"
              value={values.available_seats}
              onChange={handleFieldChange('available_seats')}
              aria-invalid={Boolean(fieldErrors.available_seats)}
              aria-describedby={fieldErrors.available_seats ? errorId('available_seats') : undefined}
              className={inputClassName(Boolean(fieldErrors.available_seats))}
            />
          </FormField>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-sky-900/15 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="min-h-11 rounded-full border border-white/85 bg-white/75 px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-2xs transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="min-h-11 rounded-full bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isEditMode
              ? isSubmitting
                ? 'Saving changes...'
                : 'Save changes'
              : isSubmitting
                ? 'Creating event...'
                : 'Save event'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
