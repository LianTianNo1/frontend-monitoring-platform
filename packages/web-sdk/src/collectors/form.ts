import type { MonitorClient } from '../core/client';

function resolveFormId(form: HTMLFormElement | null) {
  if (!form) {
    return 'unknown-form';
  }

  return form.id || form.getAttribute('name') || form.getAttribute('data-form-id') || 'anonymous-form';
}

export function registerFormCollector(client: MonitorClient) {
  document.addEventListener(
    'focusin',
    (event) => {
      const target = event.target;
      if (
        !(target instanceof HTMLInputElement) &&
        !(target instanceof HTMLTextAreaElement) &&
        !(target instanceof HTMLSelectElement)
      ) {
        return;
      }

      const formId = resolveFormId(target.form);
      client.markFormStarted(formId);
      client.reportFormLifecycle({
        action: 'focus',
        formId,
        fieldName: target.name || target.id || 'unknown-field',
      });
    },
    true,
  );

  document.addEventListener(
    'input',
    (event) => {
      const target = event.target;
      if (
        !(target instanceof HTMLInputElement) &&
        !(target instanceof HTMLTextAreaElement) &&
        !(target instanceof HTMLSelectElement)
      ) {
        return;
      }

      client.reportFormLifecycle({
        action: 'input',
        formId: resolveFormId(target.form),
        fieldName: target.name || target.id || 'unknown-field',
        empty: !target.value,
      });
    },
    true,
  );

  document.addEventListener(
    'focusout',
    (event) => {
      const target = event.target;
      if (
        !(target instanceof HTMLInputElement) &&
        !(target instanceof HTMLTextAreaElement) &&
        !(target instanceof HTMLSelectElement)
      ) {
        return;
      }

      const fieldType =
        target instanceof HTMLInputElement
          ? target.type || 'text'
          : target instanceof HTMLTextAreaElement
            ? 'textarea'
            : 'select';

      client.pushEvent({
        type: 'form_field',
        level: 'info',
        payload: {
          action: 'blur',
          formId: resolveFormId(target.form),
          fieldName: target.name || target.id || 'unknown-field',
          fieldType,
          empty: !target.value,
        },
      });

      client.recordReplayEvent({
        type: 'form_field',
        formId: resolveFormId(target.form),
        fieldName: target.name || target.id || 'unknown-field',
        value: !target.value ? '' : '***',
      });
    },
    true,
  );

  document.addEventListener(
    'submit',
    (event) => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement)) {
        return;
      }

      const formId = resolveFormId(form);
      const startedAt = client.getFormStartedAt(formId);
      client.reportFormLifecycle({
        action: 'submit_attempt',
        formId,
        duration: startedAt ? Date.now() - startedAt : undefined,
      });
    },
    true,
  );
}
