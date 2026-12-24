import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreateInterviewDto, SendInterviewMessageDto } from './dto/interview.dto';
import { InterviewsService } from './interviews.service';

@ApiTags('AI Practice Interviews')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('interviews')
export class InterviewsController {
  constructor(private readonly interviewsService: InterviewsService) {}

  @Post()
  @ApiOperation({ summary: 'Start a new AI-assisted practice interview session' })
  async create(
    @Body() dto: CreateInterviewDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.interviewsService.createSession(user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List interview sessions for the signed-in user' })
  async list(@CurrentUser() user: AuthenticatedUser) {
    return this.interviewsService.listSessions(user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get an interview session and messages' })
  async getById(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.interviewsService.getSession(id, user.id);
  }

  @Post(':id/messages')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Submit a candidate answer and receive an AI follow-up question' })
  async sendMessage(
    @Param('id') id: string,
    @Body() dto: SendInterviewMessageDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.interviewsService.sendMessage(id, user.id, dto);
  }

  @Post(':id/complete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Complete the interview session and generate practice feedback' })
  async complete(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.interviewsService.completeSession(id, user.id);
  }

  @Get(':id/feedback')
  @ApiOperation({ summary: 'Get generated feedback for a completed interview session' })
  async getFeedback(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.interviewsService.getFeedback(id, user.id);
  }
}
