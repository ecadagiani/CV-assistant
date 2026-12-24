import { Group, Text, UnstyledButton } from '@mantine/core';

import type { MarkStyle } from './markStyle';

type LegendProps = {
  /** The positions of the hidden items. */
  hidden: ReadonlySet<number>;
  items: readonly ({ label: string } & MarkStyle)[];
  onToggle: (index: number) => void;
  shape: 'line' | 'square';
};

function Swatch({ color, dash, shape }: { shape: LegendProps['shape'] } & MarkStyle) {
  if (shape === 'square') {
    return (
      <svg aria-hidden height={12} width={12}>
        <rect fill={color} height={12} rx={2} width={12} />
      </svg>
    );
  }
  return (
    <svg aria-hidden height={12} width={24}>
      <line stroke={color} strokeDasharray={dash.join(' ')} strokeWidth={2} x1={0} x2={24} y1={6} y2={6} />
    </svg>
  );
}

/** A button per line or slice, which hides it or shows it. In HTML, it wraps on a phone and works with the keyboard. */
function Legend({ hidden, items, onToggle, shape }: LegendProps) {
  return (
    <Group component="ul" gap={4} justify="center" m={0} p={0} style={{ listStyle: 'none' }}>
      {items.map(({ color, dash, label }, index) => {
        const isHidden = hidden.has(index);
        return (
          // not the label as the key: a country can be named "Other", as the slice of the smallest ones
          <li key={index}>
            <UnstyledButton
              aria-pressed={!isHidden}
              mih={24}
              onClick={() => {
                onToggle(index);
              }}
              px={6}
              style={{ alignItems: 'center', borderRadius: 'var(--mantine-radius-sm)', display: 'flex', gap: 6 }}
              title={isHidden ? `Show ${label}` : `Hide ${label}`}
            >
              <Swatch color={isHidden ? '#c2c2c2' : color} dash={dash} shape={shape} />
              <Text c={isHidden ? 'dimmed' : 'gray.8'} size="xs" td={isHidden ? 'line-through' : undefined}>
                {label}
              </Text>
            </UnstyledButton>
          </li>
        );
      })}
    </Group>
  );
}

export default Legend;
