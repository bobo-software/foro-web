import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import LineItemsEditor, { type LineRow } from './LineItemsEditor';

function Wrapper({ initial }: { initial: LineRow[] }) {
  const [rows, setRows] = useState(initial);
  return <LineItemsEditor rows={rows} stockItems={[]} currency="ZAR" onChange={setRows} />;
}

const row: LineRow = {
  id: 'r1',
  description: 'Initial line',
  quantity: 2,
  unit_price: 100,
  discountPercent: 0,
  unit_type: 'qty',
};

describe('LineItemsEditor', () => {
  it('places the qty/hrs toggle before the quantity input and shows the Enter hint while editing', async () => {
    const user = userEvent.setup();
    render(<Wrapper initial={[row]} />);

    await user.click(screen.getByText('Initial line'));

    const qtyButton = screen.getByRole('button', { name: 'Qty' });
    const quantityInput = screen.getAllByRole('spinbutton')[0];
    expect(
      qtyButton.compareDocumentPosition(quantityInput) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(screen.getByText(/to save this line and add a new one below/i)).toBeInTheDocument();
  });

  it('keeps the current line and adds a new one below when Enter is pressed', async () => {
    const user = userEvent.setup();
    render(<Wrapper initial={[row]} />);

    await user.click(screen.getByText('Initial line'));
    const description = screen.getByPlaceholderText('Item description');
    await user.clear(description);
    await user.type(description, 'First line{Enter}');

    // Current line is saved into view mode; a fresh blank editor opens below it.
    expect(screen.getByText('First line')).toBeInTheDocument();
    const nextInput = screen.getByPlaceholderText('Item description');
    expect(nextInput).toHaveValue('');
    expect(nextInput).toHaveFocus();
  });
});
