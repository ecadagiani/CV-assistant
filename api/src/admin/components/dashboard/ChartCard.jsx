import { Box, H5, Text } from '@adminjs/design-system';
import PropTypes from 'prop-types';
import React from 'react';
import { Chart } from 'react-google-charts';

import { Card, NumberChart } from './styles';

export function ChartCard({
  boxWidth = [1, 1 / 2],
  chartHeight = '400px',
  chartType = '',
  chartWidth = '100%',
  controllers = undefined,
  data,
  link = undefined,
  options = {},
  title,
  type,
}) {
  return (
    <Box p="lg" width={boxWidth}>
      <Card as={link && 'a'} href={link}>
        {controllers}
        <Text textAlign="center">
          {type === 'number' && <NumberChart variant="lg">{data}</NumberChart>}
          {type === 'chart' && (
            <Chart chartType={chartType} data={data} height={chartHeight} options={options} width={chartWidth} />
          )}
          <H5 mt="md">{title}</H5>
        </Text>
      </Card>
    </Box>
  );
}

ChartCard.propTypes = {
  boxWidth: PropTypes.array,
  chartHeight: PropTypes.string,
  chartType: PropTypes.string,
  chartWidth: PropTypes.string,
  controllers: PropTypes.node,
  data: PropTypes.oneOfType([PropTypes.array, PropTypes.number, PropTypes.object]).isRequired,
  link: PropTypes.string,
  options: PropTypes.object,
  title: PropTypes.string.isRequired,
  type: PropTypes.oneOf(['number', 'chart']).isRequired,
};

export default ChartCard;
