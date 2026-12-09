import { Group, Text, UnstyledButton } from '@mantine/core';

type Item = { color: string; dash: readonly number[]; label: string };

type Props = {
  /** The positions of the hidden items. */
  hidden: ReadonlySet<number>;
  items: readonly Item[];
  onToggle: (index: number) => void;
  /** A line sample for line series, a square for slices. */
  shape: 'line' | 'square';
};

function Swatch({ color, dash, shape }: { color: string; dash: readonly number[]; shape: Props['shape'] }) {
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

/**
 * The legend of a chart: one toggle button per series or slice, wrapping on as many rows as it needs.
 */
function Legend({ hidden, items, onToggle, shape }: Props) {
  return (
    <Group component="ul" gap={4} justify="center" m={0} p={0} style={{ listStyle: 'none' }}>
      {items.map((item, index) => {
        const isHidden = hidden.has(index);
        return (
          <li key={item.label}>
            <UnstyledButton
              aria-pressed={!isHidden}
              mih={24}
              onClick={() => {
                onToggle(index);
              }}
              px={6}
              style={{ alignItems: 'center', borderRadius: 'var(--mantine-radius-sm)', display: 'flex', gap: 6 }}
              title={isHidden ? `Show ${item.label}` : `Hide ${item.label}`}
            >
              <Swatch color={isHidden ? '#c2c2c2' : item.color} dash={item.dash} shape={shape} />
              <Text c={isHidden ? 'dimmed' : 'gray.8'} size="xs" td={isHidden ? 'line-through' : undefined}>
                {item.label}
              </Text>
            </UnstyledButton>
          </li>
        );
      })}
    </Group>
  );
}

export default Legend;
