import { animate, AnimationTriggerMetadata, keyframes, state, style, transition, trigger } from '@angular/animations';

const HEADER_ANIMATION_TIMINGS: string = '300ms ease-out';

export const EXPANSION_PANEL_ANIMATION_TIMING: string = '225ms cubic-bezier(0.4,0.0,0.2,1)';

export const HEADER_ANIMATIONS: AnimationTriggerMetadata[] = [
  trigger('showBackground', [
    state('show', style({
      "background-color": 'rgba(255, 255, 255, 0.6)'
    })),
    state('hide', style({
      "background-color": 'rgba(255, 255, 255, 1)'
    })),
    transition('hide <=> show', [
      animate('0.3s')
    ])
  ]),
  trigger('toggleMenu', [
    transition(':enter', [
      animate(HEADER_ANIMATION_TIMINGS, keyframes([
        style({opacity: 0}),
        style({opacity: .5}),
        style({opacity: .75}),
        style({opacity: 1})
      ]))
    ]),
    transition(':leave', [
      animate(HEADER_ANIMATION_TIMINGS, keyframes([
          style({opacity: 1}),
          style({opacity: .75}),
          style({opacity: .5}),
          style({opacity: 0})
        ])
      )
    ]),
  ]),
  trigger('bodyExpansion', [
    state('collapsed, void', style({height: '0px',opacity: 0 , visibility: 'hidden'})),
    state('expanded', style({height: '*', visibility: ''})),
    transition(
      'expanded <=> collapsed',
      animate(EXPANSION_PANEL_ANIMATION_TIMING)
    )
  ])
]
