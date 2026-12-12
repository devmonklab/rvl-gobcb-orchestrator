import { TestBed } from '@angular/core/testing';
import { HttpRequest, HttpHandler } from '@angular/common/http';
import { ProgramIdInterceptor } from './program-id.interceptor';

describe('ProgramIdInterceptor', () => {
  let interceptor: ProgramIdInterceptor;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    interceptor = new ProgramIdInterceptor();
  });

  it('should be created', () => {
    expect(interceptor).toBeTruthy();
  });

  it('should add X-Program-Id header from localStorage', () => {
    // Arrange
    const request = new HttpRequest('GET', '/dummy-url');
    const handler: HttpHandler = {
      handle: jasmine.createSpy('handle')
    };

    spyOn(localStorage, 'getItem').and.returnValue('42');

    // Act
    interceptor.intercept(request, handler);

    // Assert
    const calledWith = (handler.handle as jasmine.Spy).calls.argsFor(0)[0];
    expect(calledWith.headers.get('X-Program-Id')).toBe('42');
  });
});
