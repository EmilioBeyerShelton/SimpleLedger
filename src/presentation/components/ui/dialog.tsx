import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/infrastructure/utils/cn';

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogPortal = DialogPrimitive.Portal;
const DialogClose = DialogPrimitive.Close;

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      'fixed inset-0 z-50 bg-black/50 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
      className
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

// Mobile breakpoint check, matching Tailwind's default `md` (768px) — used
// to gate the drag-to-dismiss gesture below to the mobile, top-anchored
// presentation only. The desktop dialog stays centered, where "pull down"
// isn't a meaningful dismiss direction.
function isDesktopViewport(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches;
}

// Software-keyboard detection for `centeredOnMobile` (see DialogContent)
// below — a centered dialog's vertical center is computed against the full
// layout viewport (`window.innerHeight`), so once a keyboard covers the
// bottom of the screen, "centered" would actually render partway behind it
// rather than in the middle of the visible area. `visualViewport` shrinks
// to the *visible* area a keyboard leaves behind while `innerHeight` stays
// fixed, so comparing the two is the standard way to detect one without a
// dedicated browser API for it. The 0.85 threshold is deliberately loose:
// real keyboards eat 30-50% of viewport height, while ordinary browser-UI
// changes (address bar show/hide on scroll, etc.) rarely cost more than
// 10-15%, so this comfortably separates the two without false positives.
// Browsers with no `visualViewport` support (older WebViews) just never
// report a keyboard, which only means they keep the centered presentation
// throughout — a reasonable fallback, not a broken one.
function useKeyboardVisible(): boolean {
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!vv) return;
    function handleResize() {
      setVisible(vv!.height < window.innerHeight * 0.85);
    }
    handleResize();
    vv.addEventListener('resize', handleResize);
    return () => vv.removeEventListener('resize', handleResize);
  }, []);

  return visible;
}

const DRAG_DISMISS_THRESHOLD_PX = 200;

// Pointerdown starting on one of these shouldn't arm the drag gesture —
// otherwise pulling down would hijack taps on buttons/inputs, or dragging
// text in a field, instead of letting them work normally.
function isInteractiveTarget(target: EventTarget | null): boolean {
  return !!(target as HTMLElement | null)?.closest?.(
    'button, a, input, textarea, select, [role="button"], [contenteditable="true"]'
  );
}

interface DialogContentProps extends React.ComponentPropsWithoutRef<
  typeof DialogPrimitive.Content
> {
  /** Vertically centers the dialog on mobile too, matching the desktop `md:`
   * presentation, instead of the default top-anchored + drag-to-dismiss
   * mobile layout. Falls back to the default top-anchored layout while a
   * software keyboard is visible (see useKeyboardVisible above) — same
   * reasoning as the desktop-vs-mobile split already had ("pull down"/
   * centered-in-empty-space stops making sense once a keyboard is eating
   * the bottom of the screen). Off by default so every existing dialog
   * (Add expense, Filter, ConfirmDialog, ...) keeps its current mobile
   * presentation unchanged. */
  centeredOnMobile?: boolean;
}

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  DialogContentProps
>(({ className, children, centeredOnMobile, ...props }, ref) => {
  const closeRef = React.useRef<React.ElementRef<typeof DialogPrimitive.Close>>(null);
  const contentRef = React.useRef<HTMLDivElement | null>(null);
  const dragStartY = React.useRef(0);
  const [dragging, setDragging] = React.useState(false);
  const [dragY, setDragY] = React.useState(0);
  const keyboardVisible = useKeyboardVisible();
  const mobileCentered = !!centeredOnMobile && !keyboardVisible;

  function setRefs(node: HTMLDivElement | null) {
    contentRef.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) (ref as React.MutableRefObject<HTMLDivElement | null>).current = node;
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    // A vertically-centered dialog has room above and below it, so a
    // downward drag no longer reads as "pull the sheet down and off the
    // top of the screen" the way it does for the default top-anchored
    // mobile layout — same reasoning `isDesktopViewport()` already used to
    // skip dragging on desktop's centered presentation.
    if (isDesktopViewport() || mobileCentered) return;
    if (isInteractiveTarget(e.target)) return;
    // Only arm the drag when the dialog's own scrollable content is
    // already at the top — otherwise the first bit of a downward drag on
    // a long, scrolled dialog should just scroll it back up, not start
    // dragging the whole dialog toward dismissal.
    if ((contentRef.current?.scrollTop ?? 0) > 0) return;
    dragStartY.current = e.clientY;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    // Only downward movement counts — dragging up shouldn't do anything,
    // since the dialog is already anchored to the top of the screen.
    setDragY(Math.max(0, e.clientY - dragStartY.current));
  }

  function handlePointerUp() {
    if (!dragging) return;
    setDragging(false);
    if (dragY > DRAG_DISMISS_THRESHOLD_PX) {
      // Goes through the same Close button every "X" click already uses,
      // rather than reaching into Radix's internal open-state context
      // directly — this stays a supported, public interaction (a real
      // click) instead of relying on internals that could change.
      closeRef.current?.click();
    }
    // Dropping `dragging` removes the inline `transform`/`transition:none`
    // override below on the next render, so the element's transform falls
    // back to its CSS class value (translateY 0 on mobile) — the class's
    // own `transition-transform` then animates that change, giving a
    // "spring back" snap with no extra state bookkeeping needed.
    setDragY(0);
  }

  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        ref={setRefs}
        style={
          dragging ? { transform: `translate(-50%, ${dragY}px)`, transition: 'none' } : undefined
        }
        className={cn(
          'fixed left-1/2 z-50 grid max-h-[85vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 gap-4 overflow-y-auto overscroll-y-contain rounded-lg border bg-background p-5 shadow-lg transition-transform duration-200 ease-out data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95',
          mobileCentered
            ? 'top-1/2 -translate-y-1/2 transition-none'
            : 'top-[max(1rem,env(safe-area-inset-top))] md:top-1/2 md:-translate-y-1/2 md:transition-none',
          className
        )}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        {...props}
      >
        {children}
        <DialogPrimitive.Close
          ref={closeRef}
          className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
        >
          <X className="h-4 w-4" />
          <span className="sr-only">Close</span>
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPortal>
  );
});
DialogContent.displayName = DialogPrimitive.Content.displayName;

const DialogHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('flex flex-col gap-1.5 pr-6 text-left', className)} {...props} />
);

const DialogFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-between', className)}
    {...props}
  />
);

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn('text-lg font-semibold leading-none', className)}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogClose,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle
};
