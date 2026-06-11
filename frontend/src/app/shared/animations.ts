import {
  trigger, transition, style, animate, query, stagger
} from '@angular/animations';

export const fadeSlide = trigger('fadeSlide', [
  transition(':enter', [
    style({ opacity: 0, transform: 'translateY(16px)' }),
    animate('300ms cubic-bezier(.2,.8,.3,1.1)', style({ opacity: 1, transform: 'none' })),
  ]),
  transition(':leave', [
    animate('180ms ease', style({ opacity: 0, transform: 'translateY(8px)' })),
  ]),
]);

export const listStagger = trigger('listStagger', [
  transition('* => *', [
    query(':enter', [
      style({ opacity: 0, transform: 'translateY(14px) scale(.98)' }),
      stagger(50, animate('350ms cubic-bezier(.2,.8,.3,1.1)',
        style({ opacity: 1, transform: 'none' }))),
    ], { optional: true }),
  ]),
]);

export const scaleIn = trigger('scaleIn', [
  transition(':enter', [
    style({ opacity: 0, transform: 'scale(.85)' }),
    animate('250ms cubic-bezier(.2,.8,.3,1.2)', style({ opacity: 1, transform: 'none' })),
  ]),
]);
