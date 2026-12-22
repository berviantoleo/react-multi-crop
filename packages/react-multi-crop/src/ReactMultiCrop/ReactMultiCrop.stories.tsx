import { Meta, StoryObj } from '@storybook/react';
import { fn } from 'storybook/test';

import ReactMultiCrop from './ReactMultiCrop';

const meta: Meta<typeof ReactMultiCrop> = {
  component: ReactMultiCrop,
  argTypes: {
    cropBackgroundColor: {
      options: ['yellow', 'blue', 'red'],
      control: {
        type: 'select',
      },
    },
  },
};

export default meta;

type Story = StoryObj<typeof ReactMultiCrop>;

export const DefaultEditable: Story = {
  args: {
    id: 'defaultEdit',
    image: 'https://picsum.photos/800',
    readonly: false,
    includeDataUrl: false,
    includeHtmlCanvas: false,
    cropBackgroundColor: 'yellow',
    cropBackgroundOpacity: 0.3,
    input: {
      onChange: fn(),
    },
  },
};

export const TouchAndResponsive: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'For touch and small screens. Pinch to zoom, drag with two fingers to pan, double-tap to create a crop (double-tap a crop to duplicate it), and use the Delete selected button to remove a crop without a keyboard. The canvas fits its container width. Try a phone-sized viewport.',
      },
    },
    viewport: { defaultViewport: 'mobile1' },
  },
  args: {
    id: 'touchResponsive',
    image: 'https://picsum.photos/800',
    readonly: false,
    responsive: true,
    showDeleteButton: true,
    includeDataUrl: false,
    includeHtmlCanvas: false,
    cropBackgroundColor: 'yellow',
    cropBackgroundOpacity: 0.3,
    input: {
      onChange: fn(),
    },
  },
};

export const DefaultReadOnly: Story = {
  args: {
    id: 'defaultReadonly',
    image: 'https://picsum.photos/800',
    readonly: true,
    includeDataUrl: false,
    includeHtmlCanvas: false,
    cropBackgroundColor: 'yellow',
    cropBackgroundOpacity: 0.3,
    record: {
      clippings: [
        {
          id: '1',
          rect: {
            x1: 0.1,
            x2: 0.2,
            y1: 0.1,
            y2: 0.2,
          },
        },
        {
          id: '2',
          rect: {
            x1: 0.3,
            x2: 0.4,
            y1: 0.3,
            y2: 0.4,
          },
        },
        {
          id: '3',
          rect: {
            x1: 0.8,
            x2: 1.0,
            y1: 0.8,
            y2: 1.0,
          },
        },
      ],
    },
    input: {
      onChange: fn(),
    },
  },
};
