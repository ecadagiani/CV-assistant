import { Paper, Text } from '@mantine/core';

type StatCardProps = {
  /** Makes the whole card a link. */
  href?: string | undefined;
  title: string;
  value: string;
};

/** A large figure above what it counts. */
function StatCard({ href, title, value }: StatCardProps) {
  const content = (
    <>
      <Text fw={700} fz={32} lh={1.2}>
        {value}
      </Text>
      <Text c="dimmed" mt={4} size="sm">
        {title}
      </Text>
    </>
  );
  if (href === undefined) {
    return (
      <Paper h="100%" p="md" withBorder>
        {content}
      </Paper>
    );
  }
  return (
    <Paper c="inherit" component="a" h="100%" href={href} p="md" td="none" withBorder>
      {content}
    </Paper>
  );
}

export default StatCard;
