import {HttpClient} from '@angular/common/http';
import { Injectable } from '@angular/core';
import {ApplicationConfigService} from '../../../core/application-config.service';
import {CommonService} from '../../../shared/services/common.service';
import { Observable } from 'rxjs';
import {ProgramSettings} from '../models/program-setting.model';

@Injectable({
  providedIn: 'root'
})
export class ProgramSettingsService {
  resourceUrl: string;
  constructor(
    protected http: HttpClient,
    private readonly applicationConfigService: ApplicationConfigService,
    private readonly commonService: CommonService
  ) {
    this.resourceUrl = this.applicationConfigService.getEndpointFor();
  }

  getProgramSettingsByProgramId(programId: number) {
    return this.http.get<ProgramSettings>(`${this.resourceUrl}/program-settings/${programId}`);
  }
  updateProgramSettings(payload: FormData): Observable<any> {
    return this.http.put(`${this.resourceUrl}/program-settings`, payload);
  }
}
