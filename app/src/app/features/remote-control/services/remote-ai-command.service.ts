import { Injectable } from '@angular/core';
import { firstValueFrom, isObservable, Observable } from 'rxjs';
import { AiCommandResponse } from '../../../services/api.service';

type RemoteAiExecutor = (command: string) =>
  | AiCommandResponse
  | Promise<AiCommandResponse>
  | Observable<AiCommandResponse>;

@Injectable({ providedIn: 'root' })
export class RemoteAiCommandService {
  private executor: RemoteAiExecutor | null = null;

  registerExecutor(executor: RemoteAiExecutor): void {
    this.executor = executor;
  }

  unregisterExecutor(executor: RemoteAiExecutor): void {
    if (this.executor === executor) {
      this.executor = null;
    }
  }

  async execute(command: string): Promise<AiCommandResponse> {
    const trimmedCommand = command.trim();

    if (!trimmedCommand) {
      return {
        message: 'Please enter a command.',
        success: false,
        requiresClarification: false,
        actions: [],
      };
    }
    if (!this.executor) {
      return {
        message: 'AI is not available on the active board.',
        success: false,

        requiresClarification: false,
        actions: [],
      };

    }

    const result = this.executor(trimmedCommand);
    if (isObservable(result)) {
      return firstValueFrom(result);
    }

    return Promise.resolve(result);
  }
}
