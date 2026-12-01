import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Text } from 'react-native';
import App from '../App';

describe('App', () => {
  it('renders the sign-in screen when signed out', async () => {
    let renderer: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(<App />);
    });
    const labels = renderer!.root
      .findAll(instance => instance.type === Text)
      .map(instance => String(instance.props.children));
    expect(labels).toContain('Know where your money goes.');
    expect(labels).toContain('Log in');
    expect(labels).toContain('Register');
    ReactTestRenderer.act(() => {
      renderer!.unmount();
    });
  });
});
