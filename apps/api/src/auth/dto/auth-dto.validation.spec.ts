import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { LoginDto } from './login.dto';
import { RegisterDto } from './register.dto';

describe('Auth DTO Validation', () => {
  it('accepts valid RegisterDto and normalizes email', async () => {
    const dto = plainToInstance(RegisterDto, {
      name: '  Priya Sharma  ',
      email: '  Priya@Example.COM ',
      password: 'StrongP@ss123',
    });

    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
    expect(dto.name).toBe('Priya Sharma');
    expect(dto.email).toBe('priya@example.com');
  });

  it('rejects weak password and invalid email on RegisterDto', async () => {
    const dto = plainToInstance(RegisterDto, {
      name: 'P',
      email: 'not-an-email',
      password: 'weak',
    });

    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThanOrEqual(3);
  });

  it('validates LoginDto email and password', async () => {
    const invalid = plainToInstance(LoginDto, { email: 'bad', password: '' });
    expect((await validate(invalid)).length).toBeGreaterThanOrEqual(2);

    const valid = plainToInstance(LoginDto, {
      email: 'user@example.com',
      password: 'any-non-empty-password',
    });
    expect(await validate(valid)).toHaveLength(0);
  });
});
