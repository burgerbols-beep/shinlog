import { fireEvent, render, screen } from '@testing-library/react-native';

import type { NewRun } from '@/data';
import type { Run } from '@/domain/types';

import { LogRunForm } from '../log-run-form';
import { formatLocalTimestamp } from '../timestamp';

const NOW = new Date(2026, 10, 30, 18, 5, 0);

function fakeRepository(fail = false) {
  const create = jest.fn(async (input: NewRun): Promise<Run> => {
    if (fail) throw new Error('disk full');
    return {
      id: '00000000-0000-4000-8000-000000000001',
      distanceKm: null,
      durationS: null,
      painDuring: null,
      painAfter: null,
      painAfterAt: null,
      healthId: null,
      note: null,
      ...input,
    };
  });
  return { create };
}

async function renderForm(repository = fakeRepository()) {
  await render(<LogRunForm repository={repository} now={() => NOW} />);
  return repository;
}

describe('LogRunForm', () => {
  it('saves a run with two taps on this screen: a rating, then Save', async () => {
    const repository = await renderForm();

    await fireEvent.press(screen.getByRole('radio', { name: 'Pain 4 of 10' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save run' }));

    expect(repository.create).toHaveBeenCalledTimes(1);
    expect(repository.create).toHaveBeenCalledWith({
      endedAt: formatLocalTimestamp(NOW),
      source: 'manual',
      painDuring: 4,
      distanceKm: null,
      durationS: null,
      note: null,
    });
  });

  it('shows a receipt and is ready for the next run after saving', async () => {
    await renderForm();

    await fireEvent.press(screen.getByRole('radio', { name: 'Pain 7 of 10' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save run' }));

    expect(await screen.findByText('Run saved')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Pain 7 of 10' })).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Save run' })).toBeDisabled();
  });

  it('cannot save before a rating is chosen', async () => {
    const repository = await renderForm();

    const save = screen.getByRole('button', { name: 'Save run' });
    expect(save).toBeDisabled();
    await fireEvent.press(save);

    expect(repository.create).not.toHaveBeenCalled();
  });

  it('marks the chosen rating for VoiceOver', async () => {
    await renderForm();

    await fireEvent.press(screen.getByRole('radio', { name: 'Pain 0 of 10' }));

    expect(screen.getByRole('radio', { name: 'Pain 0 of 10' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Pain 1 of 10' })).not.toBeChecked();
    expect(screen.getAllByRole('radio')).toHaveLength(11);
  });

  it('saves the optional fields', async () => {
    const repository = await renderForm();

    await fireEvent.press(screen.getByRole('radio', { name: 'Pain 3 of 10' }));
    await fireEvent.changeText(screen.getByLabelText('Distance in kilometres'), '7,5');
    await fireEvent.changeText(
      screen.getByLabelText('Duration, in minutes or as hours, minutes and seconds'),
      '45:30',
    );
    await fireEvent.changeText(screen.getByLabelText('Note'), 'hills');
    await fireEvent.press(screen.getByRole('button', { name: 'Save run' }));

    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ distanceKm: 7.5, durationS: 2730, note: 'hills' }),
    );
  });

  it('shows what is wrong and saves nothing when a field is invalid', async () => {
    const repository = await renderForm();

    await fireEvent.press(screen.getByRole('radio', { name: 'Pain 3 of 10' }));
    await fireEvent.changeText(screen.getByLabelText('Distance in kilometres'), 'far');
    await fireEvent.press(screen.getByRole('button', { name: 'Save run' }));

    expect(screen.getByRole('alert')).toHaveTextContent(/distance in kilometres/);
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('removes the error under a field once the field is changed', async () => {
    await renderForm();

    await fireEvent.press(screen.getByRole('radio', { name: 'Pain 3 of 10' }));
    await fireEvent.changeText(screen.getByLabelText('Distance in kilometres'), 'far');
    await fireEvent.press(screen.getByRole('button', { name: 'Save run' }));
    expect(screen.getByRole('alert')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Distance in kilometres'), '7,5');

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('keeps the draft and says so when saving fails', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    await renderForm(fakeRepository(true));

    await fireEvent.press(screen.getByRole('radio', { name: 'Pain 5 of 10' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save run' }));

    expect(await screen.findByText('The run was not saved. Try again.')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Pain 5 of 10' })).toBeChecked();
    consoleError.mockRestore();
  });

  it('uses now as end time until another is chosen', async () => {
    await renderForm();

    expect(screen.getByText('Now')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Change end time' }));
    expect(screen.getByRole('button', { name: 'Use now' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Use now' }));
    expect(screen.getByText('Now')).toBeOnTheScreen();
  });
});
