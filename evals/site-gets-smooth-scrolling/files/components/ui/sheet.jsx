'use client';

// shadcn/ui Sheet, trimmed: a Radix Dialog that slides in from the side.
import * as DialogPrimitive from '@radix-ui/react-dialog';

export const Sheet = DialogPrimitive.Root;
export const SheetTrigger = DialogPrimitive.Trigger;
export const SheetTitle = DialogPrimitive.Title;

export function SheetContent({ children, ...props }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay style={{ position: 'fixed', inset: 0, background: 'rgb(0 0 0 / .5)' }} />
      <DialogPrimitive.Content
        style={{ position: 'fixed', top: 0, right: 0, bottom: 0, width: '80%', maxWidth: 320, background: '#fff', padding: 24, display: 'flex', flexDirection: 'column', gap: 12 }}
        {...props}
      >
        {children}
        <DialogPrimitive.Close aria-label="Close" style={{ position: 'absolute', top: 16, right: 16 }}>×</DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
