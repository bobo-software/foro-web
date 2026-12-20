import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { MessageText } from './AssistantMessageItem';

function renderText(content: string) {
  return render(
    <MemoryRouter>
      <MessageText content={content} />
    </MemoryRouter>,
  );
}

describe('MessageText', () => {
  it('renders internal /app links as router links', () => {
    renderText('Check [INV-001](/app/invoices/12) for Acme.');
    const link = screen.getByRole('link', { name: 'INV-001' });
    expect(link).toHaveAttribute('href', '/app/invoices/12');
  });

  it('does not render external or non-app URLs as links', () => {
    renderText('See [evil](https://evil.example) and [bad](javascript:alert(1)).');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText(/evil/)).toBeInTheDocument();
  });

  it('still renders bold, code and lists', () => {
    const { container } = renderText('**Bold** and `code`\n- One\n- Two');
    expect(container.querySelector('strong')?.textContent).toBe('Bold');
    expect(container.querySelector('code')?.textContent).toBe('code');
    expect(container.querySelectorAll('li')).toHaveLength(2);
  });
});
