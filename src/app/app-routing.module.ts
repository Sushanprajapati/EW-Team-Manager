import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import {PlayerListComponent} from "./components/player-list/player-list.component";
import {TeamsComponent} from "./components/teams/teams.component";
import {AppComponent} from "./app.component";
import {HomeComponent} from "./components/home/home.component";
import {PrivacyPolicyComponent} from "./components/privacy-policy/privacy-policy.component";

const routes: Routes = [
  {path: 'players', component: PlayerListComponent},
  {path: 'teams', component: TeamsComponent},
  {path: 'home', component: HomeComponent},
  {path: 'privacy-policy', component: PrivacyPolicyComponent},

  { path: '', redirectTo: 'home', pathMatch: 'full'}, // Redirect to 'about' by default
  { path: '**', redirectTo: 'home' }  // Redirect to 'about' to handle 404
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }
