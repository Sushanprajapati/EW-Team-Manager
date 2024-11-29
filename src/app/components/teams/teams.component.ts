import { Component, OnInit } from '@angular/core';

@Component({
  selector: 'app-teams',
  templateUrl: './teams.component.html',
  styleUrls: ['./teams.component.scss']
})
export class TeamsComponent implements OnInit {
  teams: any[][] = [];

  constructor() { }

  ngOnInit(): void {
    this.loadTeams();
  }

  loadTeams(): void {

  }

  reshuffleTeams(): void {
    this.loadTeams();
  }

}
